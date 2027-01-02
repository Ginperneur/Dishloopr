-- Honest reviews: an owner answers or reports a review, but never removes it.
--  1. Nobody reviews a restaurant they run or work for; taking over a restaurant hides your own review.
--  2. report_review(): anyone reports a review with a fixed reason. It stays visible until a moderator decides.
--  3. moderate_review(): removing needs one of the same fixed reasons (a low score is not one). The review
--     is hidden, not deleted, so a decision can be undone. The decide-review function mails the outcome.
--  4. A guest deletes their own review.
--  5. Vandaag and the daily mail count reports and held reviews, and no longer count removed ones.
-- Idempotent on purpose (Lovable may apply it under another number, or twice).

-- 1. Own restaurant ------------------------------------------------------------------------------

-- Wider than has_owner_access: team members count without Pro too, and so do other managers.
CREATE OR REPLACE FUNCTION public.is_restaurant_insider(_user_id uuid, _restaurant_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.restaurants WHERE id = _restaurant_id AND claimed_by_owner_id = _user_id)
      OR EXISTS (SELECT 1 FROM public.restaurant_managers WHERE restaurant_id = _restaurant_id AND user_id = _user_id AND accepted_at IS NOT NULL)
      OR EXISTS (SELECT 1 FROM public.restaurant_team_members WHERE restaurant_id = _restaurant_id AND user_id = _user_id AND status = 'accepted')
$$;
REVOKE ALL ON FUNCTION public.is_restaurant_insider(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_restaurant_insider(uuid, uuid) TO authenticated, service_role;

-- Filled when a moderator removed the review (status 'flagged'); NULL on a flagged review means it still waits.
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS removed_reason text;
ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_removed_reason_check;
ALTER TABLE public.reviews ADD CONSTRAINT reviews_removed_reason_check CHECK (removed_reason IS NULL OR removed_reason IN
  ('nep', 'beledigend', 'privacy', 'verkeerd_restaurant', 'belangenconflict', 'onrechtmatig'));

-- Same as 20261125095000_dish_reviews.sql, plus the own-restaurant check (for everyone, admins included).
CREATE OR REPLACE FUNCTION public.guard_review_write()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v public.reviews;
BEGIN
  IF TG_OP = 'INSERT' AND auth.uid() IS NOT NULL AND public.is_restaurant_insider(NEW.user_id, NEW.restaurant_id) THEN
    RAISE EXCEPTION 'Je kunt je eigen restaurant niet beoordelen' USING ERRCODE = '42501';
  END IF;
  IF NOT public.guard_is_restricted_mod() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false;
    NEW.owner_response := NULL;
    NEW.owner_response_at := NULL;
    NEW.removed_reason := NULL;
    RETURN NEW;
  END IF;
  v := OLD;
  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.user_id THEN
    -- Author: content fields only.
    v.rating := NEW.rating; v.title := NEW.title; v.body := NEW.body; v.photos := NEW.photos;
    v.tag_votes := NEW.tag_votes; v.suggested_tags := NEW.suggested_tags; v.dishes_eaten := NEW.dishes_eaten;
    v.about_restaurant := NEW.about_restaurant; v.service_rating := NEW.service_rating;
    v.atmosphere_rating := NEW.atmosphere_rating; v.value_rating := NEW.value_rating;
  ELSE
    -- Restaurant owner: the response only.
    v.owner_response := NEW.owner_response; v.owner_response_at := NEW.owner_response_at;
  END IF;
  v.updated_at := NEW.updated_at;
  RETURN v;
END $$;

-- Reviewing first and taking over the restaurant later would get around the check above.
CREATE OR REPLACE FUNCTION public.hide_insider_reviews()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid;
  v_restaurant uuid;
BEGIN
  IF TG_TABLE_NAME = 'restaurants' THEN
    v_user := NEW.claimed_by_owner_id; v_restaurant := NEW.id;
  ELSE
    v_user := NEW.user_id; v_restaurant := NEW.restaurant_id;
  END IF;
  IF v_user IS NOT NULL AND public.is_restaurant_insider(v_user, v_restaurant) THEN
    UPDATE public.reviews SET status = 'flagged', removed_reason = 'belangenconflict'
     WHERE restaurant_id = v_restaurant AND user_id = v_user AND removed_reason IS NULL;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.hide_insider_reviews() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS hide_insider_reviews ON public.restaurants;
CREATE TRIGGER hide_insider_reviews AFTER UPDATE OF claimed_by_owner_id ON public.restaurants
  FOR EACH ROW WHEN (NEW.claimed_by_owner_id IS DISTINCT FROM OLD.claimed_by_owner_id) EXECUTE FUNCTION public.hide_insider_reviews();
DROP TRIGGER IF EXISTS hide_insider_reviews ON public.restaurant_managers;
CREATE TRIGGER hide_insider_reviews AFTER INSERT OR UPDATE ON public.restaurant_managers
  FOR EACH ROW EXECUTE FUNCTION public.hide_insider_reviews();
DROP TRIGGER IF EXISTS hide_insider_reviews ON public.restaurant_team_members;
CREATE TRIGGER hide_insider_reviews AFTER INSERT OR UPDATE ON public.restaurant_team_members
  FOR EACH ROW EXECUTE FUNCTION public.hide_insider_reviews();

-- 2. Reports -------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.review_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  reporter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- Only for a visitor without an account who wants the outcome; cleared once that mail is sent.
  reporter_email text,
  by_restaurant boolean NOT NULL DEFAULT false,
  reason text NOT NULL CHECK (reason IN ('nep', 'beledigend', 'privacy', 'verkeerd_restaurant', 'belangenconflict', 'onrechtmatig')),
  note text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'kept', 'removed')),
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS review_reports_one_per_account ON public.review_reports (review_id, reporter_id) WHERE reporter_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS review_reports_open ON public.review_reports (review_id) WHERE status = 'open';
ALTER TABLE public.review_reports ENABLE ROW LEVEL SECURITY;
-- Read only: writing goes through report_review() and moderate_review().
REVOKE ALL ON public.review_reports FROM anon, authenticated;
GRANT SELECT ON public.review_reports TO authenticated;
GRANT ALL ON public.review_reports TO service_role;
DROP POLICY IF EXISTS "Reporters see their own reports" ON public.review_reports;
CREATE POLICY "Reporters see their own reports" ON public.review_reports FOR SELECT TO authenticated USING (reporter_id = auth.uid());
DROP POLICY IF EXISTS "Mods and admins see all reports" ON public.review_reports;
CREATE POLICY "Mods and admins see all reports" ON public.review_reports FOR SELECT TO authenticated USING (public.is_moderator_or_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.report_review(p_review_id uuid, p_reason text, p_note text DEFAULT NULL, p_email text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.reviews;
  v_note text := nullif(left(trim(coalesce(p_note, '')), 1000), '');
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
BEGIN
  SELECT * INTO r FROM public.reviews WHERE id = p_review_id AND status = 'published';
  IF r.id IS NULL THEN RAISE EXCEPTION 'Deze review staat niet meer online' USING ERRCODE = 'P0002'; END IF;
  IF p_reason IS NULL OR p_reason NOT IN ('nep', 'beledigend', 'privacy', 'verkeerd_restaurant', 'belangenconflict', 'onrechtmatig') THEN
    RAISE EXCEPTION 'Kies een reden' USING ERRCODE = '22023';
  END IF;
  IF p_reason = 'onrechtmatig' AND v_note IS NULL THEN
    RAISE EXCEPTION 'Leg uit wat er onrechtmatig is' USING ERRCODE = '22023';
  END IF;
  IF auth.uid() IS NOT NULL THEN
    IF r.user_id = auth.uid() THEN RAISE EXCEPTION 'Je eigen review kun je zelf verwijderen' USING ERRCODE = '22023'; END IF;
    v_email := NULL;
  ELSE
    IF v_email IS NOT NULL AND (length(v_email) > 254 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN
      RAISE EXCEPTION 'Vul een geldig e-mailadres in' USING ERRCODE = '22023';
    END IF;
    -- One decision handles every open report, so more anonymous ones add nothing.
    IF (SELECT count(*) FROM public.review_reports WHERE review_id = r.id AND reporter_id IS NULL AND status = 'open') >= 5 THEN
      RAISE EXCEPTION 'Deze review is al gemeld en wordt bekeken' USING ERRCODE = '23505';
    END IF;
  END IF;
  INSERT INTO public.review_reports (review_id, reporter_id, reporter_email, by_restaurant, reason, note)
    VALUES (r.id, auth.uid(), v_email, auth.uid() IS NOT NULL AND public.is_restaurant_insider(auth.uid(), r.restaurant_id), p_reason, v_note)
    ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Je hebt deze review al gemeld' USING ERRCODE = '23505'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.report_review(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.report_review(uuid, text, text, text) TO anon, authenticated;

-- 3. Decision ------------------------------------------------------------------------------------

-- Returns whom decide-review has to mail: the reporters, and the author when the review was just removed.
CREATE OR REPLACE FUNCTION public.moderate_review(p_review_id uuid, p_remove boolean, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.reviews;
  v_reports jsonb;
BEGIN
  IF NOT coalesce(public.is_moderator_or_admin(auth.uid()), false) THEN
    RAISE EXCEPTION 'Alleen moderators' USING ERRCODE = '42501';
  END IF;
  IF p_remove IS NULL OR (p_remove AND (p_reason IS NULL OR p_reason NOT IN
      ('nep', 'beledigend', 'privacy', 'verkeerd_restaurant', 'belangenconflict', 'onrechtmatig'))) THEN
    RAISE EXCEPTION 'Kies een reden om de review weg te halen' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO r FROM public.reviews WHERE id = p_review_id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Review niet gevonden' USING ERRCODE = 'P0002'; END IF;
  UPDATE public.reviews
     SET status = CASE WHEN p_remove THEN 'flagged' ELSE 'published' END::public.review_status,
         removed_reason = CASE WHEN p_remove THEN p_reason END
   WHERE id = r.id;
  WITH done AS (
    UPDATE public.review_reports
       SET status = CASE WHEN p_remove THEN 'removed' ELSE 'kept' END, decided_by = auth.uid(), decided_at = now()
     WHERE review_id = r.id AND status = 'open'
    RETURNING id, reporter_id, reporter_email)
  SELECT coalesce(jsonb_agg(to_jsonb(done)), '[]') INTO v_reports FROM done;
  RETURN jsonb_build_object(
    'restaurant', (SELECT name FROM public.restaurants WHERE id = r.restaurant_id),
    'author_id', CASE WHEN p_remove AND r.removed_reason IS NULL THEN r.user_id END,
    'reports', v_reports);
END $$;
REVOKE ALL ON FUNCTION public.moderate_review(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.moderate_review(uuid, boolean, text) TO authenticated;

-- 4. Own review ----------------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users delete own reviews" ON public.reviews;
CREATE POLICY "Users delete own reviews" ON public.reviews FOR DELETE TO authenticated USING (user_id = auth.uid());

-- 5. Queues --------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.review_queue()
RETURNS TABLE (review_id uuid, created_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT q.id, min(q.at) FROM (
    SELECT r.id, r.created_at AS at FROM public.reviews r
     WHERE r.status::text = 'pending' OR (r.status::text = 'flagged' AND r.removed_reason IS NULL)
    UNION ALL SELECT p.review_id, p.created_at FROM public.review_reports p WHERE p.status = 'open'
  ) q GROUP BY q.id
$$;
REVOKE ALL ON FUNCTION public.review_queue() FROM PUBLIC, anon, authenticated;

-- Same as 20261204110000_outreach_reply_actions.sql, only the reviews line changed.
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
    'reviews', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM public.review_queue()),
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

-- Same as 20261115160000_admin_automation.sql, only the reviews line changed.
CREATE OR REPLACE FUNCTION public.admin_digest()
RETURNS TABLE (key text, label text, section text, open_count int, new_24h int, oldest_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH q(key, label, section, created) AS (
    SELECT 'claims', 'Claims die op goedkeuring wachten', 'claims', created_at FROM public.restaurant_claims
      WHERE status IN ('pending', 'email_verified', 'phone_verified', 'pending_admin_review')
    UNION ALL SELECT 'claims', 'Claims die op goedkeuring wachten', 'claims', created_at FROM public.claim_requests WHERE status = 'pending'
    UNION ALL SELECT 'edits', 'Naam of beschrijving gewijzigd', 'edits', created_at FROM public.restaurant_pending_edits WHERE status = 'pending'
    UNION ALL SELECT 'contact', 'Contactberichten', 'contact', created_at FROM public.contact_messages WHERE status = 'nieuw'
    UNION ALL SELECT 'support', 'Supportchats die een mens vragen', 'support', created_at FROM public.support_conversations
      WHERE escalated AND resolved_at IS NULL
    UNION ALL SELECT 'outreach', 'Antwoorden op de mailgolf', 'outreach', received_at FROM public.outreach_replies WHERE status = 'te_beoordelen'
    UNION ALL SELECT 'newsletter', 'Nieuwsbriefplaatsingen te beoordelen', 'newsletter', created_at FROM public.newsletter_placements WHERE status = 'paid'
    UNION ALL SELECT 'menu_service', 'Menuservice te leveren', 'package-orders', created_at FROM public.package_orders
      WHERE package = 'menu_service' AND fulfillment_status IN ('todo', 'in_progress')
    UNION ALL SELECT 'tags', 'Tag-aanvragen', 'tag-requests', created_at FROM public.restaurant_tag_requests WHERE status = 'pending'
    UNION ALL SELECT 'suggestions', 'Nieuwe restaurants voorgesteld door gasten', 'suggestions', created_at FROM public.restaurant_suggestions WHERE status = 'pending'
    UNION ALL SELECT 'reviews', 'Reviews in moderatie', 'reviews', created_at FROM public.review_queue()
    UNION ALL SELECT 'dishes', 'Gerecht-suggesties', 'dish-approval', created_at FROM public.restaurant_dishes WHERE status = 'suggested'
  )
  SELECT key, min(label), min(section), count(*)::int,
         count(*) FILTER (WHERE created > now() - interval '24 hours')::int, min(created)
    FROM q GROUP BY key
$$;
REVOKE ALL ON FUNCTION public.admin_digest() FROM public, anon, authenticated;
