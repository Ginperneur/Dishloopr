-- Admin portal: hide/unhide restaurants for good, close opt-out removal requests in one step,
-- and read every queue count in one request.
-- Idempotent: safe to run twice (Lovable re-applies migrations under a new number).

-- Hide restaurants on purpose. The reason deliberately avoids menu words, so the
-- unhide_restaurant_when_menu_complete trigger never brings them back when dishes are imported later.
CREATE OR REPLACE FUNCTION public.admin_set_restaurants_hidden(p_ids uuid[], p_hidden boolean, p_reden text DEFAULT 'verborgen door admin')
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen admins' USING ERRCODE = '42501';
  END IF;
  IF p_hidden AND coalesce(p_reden, '') ~* '(menu|gerecht|kaart|dish)' THEN
    RAISE EXCEPTION 'Reden mag geen menuwoord bevatten, anders komt het restaurant vanzelf terug' USING ERRCODE = '22023';
  END IF;

  IF p_hidden THEN
    INSERT INTO public.restaurants_verborgen (id, reden, hidden_at, was_active)
    SELECT r.id, coalesce(p_reden, 'verborgen door admin'), now(), r.is_active
      FROM public.restaurants r WHERE r.id = ANY (p_ids)
    ON CONFLICT (id) DO UPDATE SET reden = EXCLUDED.reden, hidden_at = EXCLUDED.hidden_at;
    UPDATE public.restaurants SET is_active = false, updated_at = now() WHERE id = ANY (p_ids);
  ELSE
    DELETE FROM public.restaurants_verborgen WHERE id = ANY (p_ids);
    UPDATE public.restaurants SET is_active = true, updated_at = now() WHERE id = ANY (p_ids);
  END IF;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END $$;

REVOKE ALL ON FUNCTION public.admin_set_restaurants_hidden(uuid[], boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_restaurants_hidden(uuid[], boolean, text) TO authenticated;

-- Opt-out request of type 'verwijderen': hide the restaurant and close the request in one step.
CREATE OR REPLACE FUNCTION public.admin_remove_restaurant_on_request(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_restaurant uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen admins' USING ERRCODE = '42501';
  END IF;

  SELECT restaurant_id INTO v_restaurant FROM public.restaurant_optout_requests WHERE id = p_request_id;
  IF v_restaurant IS NULL THEN
    RAISE EXCEPTION 'Verzoek is niet aan een restaurant gekoppeld' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.admin_set_restaurants_hidden(ARRAY[v_restaurant], true, 'verwijderd op verzoek eigenaar');

  UPDATE public.restaurant_optout_requests
     SET status = 'afgehandeld', afgehandeld_op = now()
   WHERE id = p_request_id;
END $$;

REVOKE ALL ON FUNCTION public.admin_remove_restaurant_on_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_remove_restaurant_on_request(uuid) TO authenticated;

-- Count and oldest open item of every admin queue in one request (sidebar badges and Vandaag).
-- Same filters as fetchQueueSnapshot in src/components/admin/adminQueues.ts, which falls back
-- to separate requests while this function does not exist yet.
CREATE OR REPLACE FUNCTION public.admin_queue_snapshot()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen admins' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'claimsNew', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM restaurant_claims WHERE status::text IN ('pending', 'email_verified', 'phone_verified')),
    'claimsLegacy', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM claim_requests WHERE status::text = 'pending'),
    'dishes', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM restaurant_dishes WHERE status::text IN ('suggested', 'needs_review')),
    'reviews', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM reviews WHERE status::text = 'pending'),
    'support', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM support_conversations WHERE escalated AND resolved_at IS NULL),
    'contact', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM contact_messages WHERE status::text = 'nieuw'),
    'edits', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM restaurant_pending_edits WHERE status::text = 'pending'),
    'tagRequests', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM restaurant_tag_requests WHERE status::text = 'pending'),
    'eventReleases', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM restaurant_events WHERE promotion_status::text = 'unpaid' AND is_active),
    'optouts', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM restaurant_optout_requests WHERE status IS NULL OR status = 'nieuw'),
    'suggestions', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM restaurant_suggestions WHERE status::text = 'pending'),
    'discovery', (SELECT jsonb_build_object('count', count(*), 'oldest', min(discovered_at)) FROM discovery_results WHERE status::text = 'pending'),
    'manualReview', (SELECT jsonb_build_object('count', count(*), 'oldest', NULL) FROM restaurants WHERE needs_manual_review),
    'outreachReplies', (SELECT jsonb_build_object('count', count(*), 'oldest', min(received_at)) FROM outreach_replies WHERE status::text = 'te_beoordelen'),
    'menuService', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM package_orders WHERE package::text = 'menu_service' AND fulfillment_status::text = 'todo')
  );
END $$;

REVOKE ALL ON FUNCTION public.admin_queue_snapshot() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_queue_snapshot() TO authenticated;
