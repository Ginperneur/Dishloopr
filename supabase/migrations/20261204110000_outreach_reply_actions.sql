-- Outreach replies: track whether the follow-up action (not only the answer) was done, and flag
-- technical feedback for development. Old replies whose action never happened show up again.
-- Idempotent: safe to run twice (Lovable re-applies migrations under a new number).

ALTER TABLE public.outreach_replies
  ADD COLUMN IF NOT EXISTS actie_afgerond_op timestamptz,
  ADD COLUMN IF NOT EXISTS development_op timestamptz;

-- Backfill: an opt-out or "not interested" reply is done once the restaurant's contact is opted out.
UPDATE public.outreach_replies r
   SET actie_afgerond_op = c.afgemeld_op
  FROM public.restaurant_contacts c
 WHERE r.actie_afgerond_op IS NULL
   AND r.categorie IN ('afmelden', 'niet_geinteresseerd')
   AND c.restaurant_id = r.restaurant_id
   AND c.afgemeld_op IS NOT NULL;

-- Backfill: a removal or wrong-person reply is done once its linked request in Afmeldingen is closed.
UPDATE public.outreach_replies r
   SET actie_afgerond_op = coalesce(o.afgehandeld_op, now())
  FROM public.restaurant_optout_requests o
 WHERE r.actie_afgerond_op IS NULL
   AND o.outreach_reply_id = r.id
   AND o.status IN ('afgehandeld', 'afgewezen');

-- Vandaag: the outreach queue now counts every reply that still needs an answer or an action.
-- Same rule as replyTodo() in src/lib/outreach.ts.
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
    'outreachReplies', (SELECT jsonb_build_object('count', count(*), 'oldest', min(received_at)) FROM outreach_replies
      WHERE status::text = 'te_beoordelen'
         OR (status::text <> 'automatisch' AND actie_afgerond_op IS NULL
             AND categorie IN ('wil_claimen', 'menu_aangeleverd', 'vraag', 'terugbellen', 'niet_geinteresseerd', 'afmelden',
                               'gegevens_onjuist', 'verwijderen', 'verkeerde_persoon', 'klacht'))),
    'menuService', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM package_orders WHERE package::text = 'menu_service' AND fulfillment_status::text = 'todo')
  );
END $$;

REVOKE ALL ON FUNCTION public.admin_queue_snapshot() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_queue_snapshot() TO authenticated;
