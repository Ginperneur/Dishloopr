-- Team access for Owner Pro. Sold as "toegang voor je team", but restaurant_team_members only stored
-- invitations and gave nobody access. Now:
--   * The verified owner of a Pro restaurant invites a colleague by email (pending row, invite mail).
--   * The colleague signs in with that confirmed email and accept_team_invites() links the account.
--   * An accepted team member gets the content rights of Mijn pagina, Gasten (reviews and private
--     feedback) and Resultaat, on top of the owner's unchanged rights. Payments, packages, Pro,
--     the team itself and ownership stay with the owner: no team policy is added there.
--   * Access ends when the owner removes the member, when Pro ends or when the claim is no longer
--     verified, because is_team_member() checks all three on every call.
-- Additive: owner policies and functions keep their rules; team rights are extra policies and an
-- extra branch in the owner functions below (bodies taken from production, owner check widened).
-- Safe to run twice.

CREATE OR REPLACE FUNCTION public.is_team_member(_user_id uuid, _restaurant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.restaurant_team_members t
    JOIN public.restaurants r ON r.id = t.restaurant_id
    WHERE t.restaurant_id = _restaurant_id
      AND t.user_id = _user_id
      AND t.status = 'accepted'
      AND t.role IN ('manager', 'staff')
      AND r.claim_status = 'verified_owner'
      AND r.claimed_by_owner_id IS DISTINCT FROM _user_id
      AND (r.owner_tier = 'pro' OR coalesce(r.owner_pro_override, false))
  )
$$;

-- Owner or team member: the content rights below. Billing keeps is_verified_owner.
CREATE OR REPLACE FUNCTION public.has_owner_access(_user_id uuid, _restaurant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_verified_owner(_user_id, _restaurant_id) OR public.is_team_member(_user_id, _restaurant_id)
$$;

REVOKE ALL ON FUNCTION public.is_team_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_owner_access(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_owner_access(uuid, uuid) TO authenticated, service_role;

-- Owners write invitations only: a browser cannot mark a row accepted, attach an account or invite
-- without Pro. Acceptance runs through accept_team_invites() (definer, so not restricted here).
CREATE OR REPLACE FUNCTION public.guard_team_member_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.guard_is_restricted_mod() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NOT EXISTS (SELECT 1 FROM public.restaurants r
                   WHERE r.id = NEW.restaurant_id AND r.claimed_by_owner_id = auth.uid()
                     AND r.claim_status = 'verified_owner'
                     AND (r.owner_tier = 'pro' OR coalesce(r.owner_pro_override, false))) THEN
      RAISE EXCEPTION 'team_requires_pro' USING ERRCODE = '42501';
    END IF;
    -- Each invitation sends a mail: at most 10 per restaurant per day.
    IF (SELECT count(*) FROM public.restaurant_team_members t
        WHERE t.restaurant_id = NEW.restaurant_id AND t.invited_at > now() - interval '1 day' AND t.role <> 'owner') >= 10 THEN
      RAISE EXCEPTION 'team_invite_limit' USING ERRCODE = '42501';
    END IF;
    NEW.invited_email := lower(btrim(NEW.invited_email));
    IF NEW.invited_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' THEN
      RAISE EXCEPTION 'Ongeldig e-mailadres' USING ERRCODE = '22023';
    END IF;
    IF NEW.role NOT IN ('manager', 'staff') THEN NEW.role := 'manager'; END IF;
    NEW.status := 'pending';
    NEW.user_id := NULL;
    NEW.accepted_at := NULL;
    NEW.invited_by := auth.uid();
    NEW.invited_at := now();
  ELSE
    -- Only the role of a colleague may change; the owner's own row and acceptance stay as they are.
    IF OLD.role = 'owner' OR NEW.role NOT IN ('manager', 'staff') THEN NEW.role := OLD.role; END IF;
    NEW.restaurant_id := OLD.restaurant_id;
    NEW.invited_email := OLD.invited_email;
    NEW.status := OLD.status;
    NEW.user_id := OLD.user_id;
    NEW.accepted_at := OLD.accepted_at;
    NEW.invited_by := OLD.invited_by;
    NEW.invited_at := OLD.invited_at;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_team_member_write ON public.restaurant_team_members;
CREATE TRIGGER guard_team_member_write
  BEFORE INSERT OR UPDATE ON public.restaurant_team_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_team_member_write();
REVOKE ALL ON FUNCTION public.guard_team_member_write() FROM PUBLIC, anon, authenticated;

-- Links pending invitations to the signed-in account, only for a confirmed email address.
CREATE OR REPLACE FUNCTION public.accept_team_invites()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN RETURN 0; END IF;
  SELECT lower(u.email) INTO v_email FROM auth.users u WHERE u.id = v_uid AND u.email_confirmed_at IS NOT NULL;
  IF v_email IS NULL THEN RETURN 0; END IF;
  UPDATE public.restaurant_team_members t
  SET user_id = v_uid, status = 'accepted', accepted_at = now()
  WHERE t.invited_email = v_email AND t.status = 'pending' AND t.role IN ('manager', 'staff')
    AND NOT EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = t.restaurant_id AND r.claimed_by_owner_id = v_uid);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END $$;

REVOKE ALL ON FUNCTION public.accept_team_invites() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_team_invites() TO authenticated;

-- Team policies: extra rights next to the owner policies (permissive policies add up).
DROP POLICY IF EXISTS "Team members view dishes" ON public.restaurant_dishes;
CREATE POLICY "Team members view dishes" ON public.restaurant_dishes FOR SELECT TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members add dishes" ON public.restaurant_dishes;
CREATE POLICY "Team members add dishes" ON public.restaurant_dishes FOR INSERT TO authenticated
  WITH CHECK (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members update dishes" ON public.restaurant_dishes;
CREATE POLICY "Team members update dishes" ON public.restaurant_dishes FOR UPDATE TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id)) WITH CHECK (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members delete dishes" ON public.restaurant_dishes;
CREATE POLICY "Team members delete dishes" ON public.restaurant_dishes FOR DELETE TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id));

DROP POLICY IF EXISTS "Team members add dishes to the catalogue" ON public.dishes;
CREATE POLICY "Team members add dishes to the catalogue" ON public.dishes FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.restaurant_team_members t
                      WHERE t.user_id = auth.uid() AND public.is_team_member(auth.uid(), t.restaurant_id)));

-- Restaurant profile: guard_restaurant_owner_update keeps writes to the owner field list.
DROP POLICY IF EXISTS "Team members update their restaurant" ON public.restaurants;
CREATE POLICY "Team members update their restaurant" ON public.restaurants FOR UPDATE TO authenticated
  USING (public.is_team_member(auth.uid(), id)) WITH CHECK (public.is_team_member(auth.uid(), id));
DROP POLICY IF EXISTS "Team members view their hidden restaurant" ON public.restaurants;
CREATE POLICY "Team members view their hidden restaurant" ON public.restaurants FOR SELECT TO authenticated
  USING (NOT is_active AND public.is_team_member(auth.uid(), id));

-- Reviews: guard_review_write lets a non-author change the owner response only.
DROP POLICY IF EXISTS "Team members respond to reviews" ON public.reviews;
CREATE POLICY "Team members respond to reviews" ON public.reviews FOR UPDATE TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id)) WITH CHECK (public.is_team_member(auth.uid(), restaurant_id));

DROP POLICY IF EXISTS "Team members upload restaurant images" ON storage.objects;
CREATE POLICY "Team members upload restaurant images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'restaurant-images' AND EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id::text = (storage.foldername(name))[1] AND public.is_team_member(auth.uid(), r.id)));
DROP POLICY IF EXISTS "Team members delete restaurant images" ON storage.objects;
CREATE POLICY "Team members delete restaurant images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'restaurant-images' AND EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id::text = (storage.foldername(name))[1] AND public.is_team_member(auth.uid(), r.id)));

DROP POLICY IF EXISTS "Team members manage exceptions" ON public.opening_hours_exceptions;
CREATE POLICY "Team members manage exceptions" ON public.opening_hours_exceptions FOR ALL TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id)) WITH CHECK (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members manage translations" ON public.restaurant_translations;
CREATE POLICY "Team members manage translations" ON public.restaurant_translations FOR ALL TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id)) WITH CHECK (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members manage templates" ON public.response_templates;
CREATE POLICY "Team members manage templates" ON public.response_templates FOR ALL TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id))
  WITH CHECK (user_id = auth.uid() AND public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members view internal feedback" ON public.internal_feedback;
CREATE POLICY "Team members view internal feedback" ON public.internal_feedback FOR SELECT TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members update internal feedback" ON public.internal_feedback;
CREATE POLICY "Team members update internal feedback" ON public.internal_feedback FOR UPDATE TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id)) WITH CHECK (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members view the menu" ON public.restaurant_menus;
CREATE POLICY "Team members view the menu" ON public.restaurant_menus FOR SELECT TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members view restaurant events" ON public.analytics_events;
CREATE POLICY "Team members view restaurant events" ON public.analytics_events FOR SELECT TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members view recommendations" ON public.owner_weekly_recommendations;
CREATE POLICY "Team members view recommendations" ON public.owner_weekly_recommendations FOR SELECT TO authenticated
  USING (public.is_team_member(auth.uid(), restaurant_id));
DROP POLICY IF EXISTS "Team members view routing events" ON public.demand_routing_events;
CREATE POLICY "Team members view routing events" ON public.demand_routing_events FOR SELECT TO authenticated
  USING (public.is_team_member(auth.uid(), source_restaurant_id) OR public.is_team_member(auth.uid(), target_restaurant_id));

-- Owner functions: the owner check now also admits team members (has_owner_access).

CREATE OR REPLACE FUNCTION public.save_restaurant_parking(p_restaurant_id uuid, p_own_parking boolean, p_street_parking boolean, p_garage_name text, p_garage_address text, p_notes text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_owner_access(auth.uid(), p_restaurant_id)) THEN
    RAISE EXCEPTION 'Not authorized to edit parking information' USING ERRCODE = '42501';
  END IF;
  IF length(coalesce(p_garage_name, '')) > 200 OR length(coalesce(p_garage_address, '')) > 300 OR length(coalesce(p_notes, '')) > 2000 THEN
    RAISE EXCEPTION 'Parking information exceeds maximum length' USING ERRCODE = '22023';
  END IF;
  IF nullif(trim(p_garage_address), '') IS NOT NULL AND nullif(trim(p_garage_name), '') IS NULL THEN
    RAISE EXCEPTION 'Garage name is required with an address' USING ERRCODE = '22023';
  END IF;
  UPDATE public.restaurants SET parking_info = jsonb_build_object(
    'own_parking', p_own_parking, 'street_parking', p_street_parking,
    'garage_name', coalesce(trim(p_garage_name), ''), 'garage_address', coalesce(trim(p_garage_address), ''), 'notes', coalesce(trim(p_notes), '')
  ) WHERE id = p_restaurant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Restaurant not found' USING ERRCODE = '22023'; END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_restaurant_opening_hours(p_restaurant_id uuid, p_hours jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  d text;
  v text;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_owner_access(auth.uid(), p_restaurant_id)) THEN
    RAISE EXCEPTION 'Alleen de geverifieerde eigenaar kan openingstijden wijzigen' USING ERRCODE = '42501';
  END IF;
  IF p_hours IS NULL OR jsonb_typeof(p_hours) <> 'object'
     OR (SELECT count(*) FROM jsonb_object_keys(p_hours)) <> 7 THEN
    RAISE EXCEPTION 'Vul alle 7 dagen in' USING ERRCODE = '22023';
  END IF;
  FOREACH d IN ARRAY ARRAY['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] LOOP
    v := p_hours ->> d;
    IF v IS NULL OR v !~ '^(gesloten|([01][0-9]|2[0-3]):[0-5][0-9] - (([01][0-9]|2[0-3]):[0-5][0-9]|24:00)(, ([01][0-9]|2[0-3]):[0-5][0-9] - (([01][0-9]|2[0-3]):[0-5][0-9]|24:00)){0,2})$' THEN
      RAISE EXCEPTION 'Ongeldige openingstijden voor %: gebruik bijvoorbeeld 11:00 - 22:00 of gesloten', d USING ERRCODE = '22023';
    END IF;
  END LOOP;
  UPDATE public.restaurants SET opening_hours = p_hours, updated_at = now() WHERE id = p_restaurant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Restaurant niet gevonden' USING ERRCODE = 'P0002'; END IF;
  RETURN p_hours;
END $function$
;

CREATE OR REPLACE FUNCTION public.set_restaurant_contact(p_restaurant_id uuid, p_phone text, p_website_url text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_phone text := NULLIF(btrim(coalesce(p_phone, '')), '');
  v_site text := NULLIF(btrim(coalesce(p_website_url, '')), '');
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_owner_access(auth.uid(), p_restaurant_id)) THEN
    RAISE EXCEPTION 'Alleen de geverifieerde eigenaar kan contactgegevens wijzigen' USING ERRCODE = '42501';
  END IF;
  IF v_phone IS NOT NULL AND (v_phone !~ '^\+?[0-9 ()-]{6,20}$' OR length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 6) THEN
    RAISE EXCEPTION 'Ongeldig telefoonnummer: gebruik bijvoorbeeld 020 123 45 67' USING ERRCODE = '22023';
  END IF;
  IF v_site IS NOT NULL AND v_site !~* '^https?://' THEN
    v_site := 'https://' || v_site;
  END IF;
  IF v_site IS NOT NULL AND (v_site !~* '^https?://[a-z0-9-]+(\.[a-z0-9-]+)+(:[0-9]+)?(/[^[:space:]]*)?$' OR length(v_site) > 300) THEN
    RAISE EXCEPTION 'Ongeldige website: gebruik bijvoorbeeld https://jouwrestaurant.nl' USING ERRCODE = '22023';
  END IF;
  UPDATE public.restaurants SET phone = v_phone, website_url = v_site, updated_at = now() WHERE id = p_restaurant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Restaurant niet gevonden' USING ERRCODE = 'P0002'; END IF;
  RETURN jsonb_build_object('phone', v_phone, 'website_url', v_site);
END $function$
;

CREATE OR REPLACE FUNCTION public.set_free_restaurant_tag(p_restaurant_id uuid, p_category text, p_value text)
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_allowed text[];
  v_cur text[];
  v_new text[];
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_owner_access(auth.uid(), p_restaurant_id)) THEN
    RAISE EXCEPTION 'Alleen de geverifieerde eigenaar kan tags kiezen' USING ERRCODE = '42501';
  END IF;
  v_allowed := CASE p_category
    WHEN 'cuisine' THEN ARRAY['Italiaans', 'Japans', 'Chinees', 'Indiaas', 'Mexicaans', 'Thais', 'Grieks', 'Spaans', 'Koreaans', 'Vietnamees', 'Amerikaans', 'Frans', 'Turks', 'Marokkaans', 'Surinaams', 'Indonesisch', 'Aziatisch', 'Mediterraans', 'Nederlands', 'Internationaal', 'Fusion', 'Midden-Oosters', 'Ethiopisch', 'Braziliaans', 'Peruaans', 'Argentijns', 'Caribisch', 'Afghaans', 'Libanees', 'Steakhouse', 'Sushi', 'Vis & Zeevruchten', 'Vegetarisch', 'Veganistisch', 'Pizza', 'Burger', 'BBQ', 'Ramen', 'Dim Sum', 'Tapas', 'Bistro', 'Brasserie', 'Gastropub']
    WHEN 'ambience' THEN ARRAY['Gezellig', 'Romantisch', 'Modern', 'Trendy', 'Klassiek', 'Casual', 'Fine Dining', 'Kindvriendelijk', 'Zakelijk', 'Levendig', 'Intiem', 'Industrieel', 'Traditioneel', 'Luxe', 'Bohemian', 'Minimalistisch', 'Warm', 'Bruisend']
    WHEN 'concept' THEN ARRAY['All you can eat', 'Shared dining', 'Teppanyaki', 'Omakase', 'Farm to table', 'Street food', 'Food hall', 'Pop-up', 'Buffet', 'À la carte', 'Tasting menu', 'Brunch spot', 'Lunchroom', 'Grand café', 'Eetcafé', 'Foodtruck', 'Dark kitchen', 'Open keuken', 'Chef''s table', 'Terras restaurant']
    WHEN 'experience' THEN ARRAY['Quick bite', 'Comfort food', 'Healthy', 'Luxe avond uit', 'Date night', 'Zakendiner', 'Familiefeest', 'Groepsdiner', 'Solo dining', 'Late night']
  END;
  IF v_allowed IS NULL OR NOT (p_value = ANY (v_allowed)) THEN
    RAISE EXCEPTION 'Onbekende tag' USING ERRCODE = '22023';
  END IF;

  SELECT CASE p_category
           WHEN 'cuisine' THEN cuisines
           WHEN 'ambience' THEN ambience_tags
           WHEN 'concept' THEN concepts
           ELSE experiences
         END
    INTO v_cur FROM public.restaurants WHERE id = p_restaurant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Restaurant niet gevonden' USING ERRCODE = 'P0002'; END IF;

  -- Replace the free slot, keep the paid extras, never list a tag twice.
  v_new := ARRAY[p_value] || array_remove(coalesce(v_cur[2:], '{}'::text[]), p_value);

  UPDATE public.restaurants SET
    cuisines      = CASE WHEN p_category = 'cuisine' THEN v_new ELSE cuisines END,
    ambience_tags = CASE WHEN p_category = 'ambience' THEN v_new ELSE ambience_tags END,
    concepts      = CASE WHEN p_category = 'concept' THEN v_new ELSE concepts END,
    experiences   = CASE WHEN p_category = 'experience' THEN v_new ELSE experiences END,
    updated_at    = now()
  WHERE id = p_restaurant_id;
  RETURN v_new;
END $function$
;

CREATE OR REPLACE FUNCTION public.publish_restaurant_menu(p_restaurant_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_owner_access(auth.uid(), p_restaurant_id)) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  UPDATE public.restaurant_menus
     SET status = 'published', published_at = now(), updated_at = now()
   WHERE restaurant_id = p_restaurant_id AND status IN ('awaiting_owner', 'published')
     AND jsonb_array_length(items) > 0;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Er is nog geen menukaart om te publiceren' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.package_orders
     SET fulfillment_status = 'done', updated_at = now()
   WHERE restaurant_id = p_restaurant_id AND package = 'menu_service' AND fulfillment_status IN ('todo', 'in_progress');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.owner_analytics_allowed(p_restaurant_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(auth.role(), '') = 'service_role'
      OR (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_owner_access(auth.uid(), p_restaurant_id)));
$function$
;

CREATE OR REPLACE FUNCTION public.owner_pro_analytics_allowed(p_restaurant_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(auth.role(), '') = 'service_role'
      OR (auth.uid() IS NOT NULL AND (
            public.has_role(auth.uid(), 'admin')
            OR (public.has_owner_access(auth.uid(), p_restaurant_id)
                AND EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = p_restaurant_id
                            AND (coalesce(r.owner_tier, '') = 'pro' OR coalesce(r.owner_pro_override, false))))));
$function$
;

CREATE OR REPLACE FUNCTION public.owner_founding_stats(p_restaurant_id uuid, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS TABLE(page_slug text, metric text, totaal bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_owner_access(auth.uid(), p_restaurant_id)) THEN RAISE EXCEPTION 'Not authorized to view Founding Partner statistics' USING ERRCODE = '42501'; END IF; RETURN QUERY SELECT u.page_slug, u.metric, sum(u.n)::bigint FROM (SELECT s.page_slug, s.metric, s.n FROM public.paid_stats_daily s WHERE s.restaurant_id = p_restaurant_id AND s.surface <> 'spotlight' AND (p_from IS NULL OR s.dag >= p_from) AND (p_to IS NULL OR s.dag <= p_to) UNION ALL SELECT f.page_slug, f.metric, f.n FROM public.founding_stats_daily f WHERE f.restaurant_id = p_restaurant_id AND (p_from IS NULL OR f.dag >= p_from) AND (p_to IS NULL OR f.dag <= p_to)) u GROUP BY 1, 2; END $function$
;

CREATE OR REPLACE FUNCTION public.clear_signature_dish(_restaurant_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_allowed boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.has_role(v_uid, 'admin'::app_role)
     OR EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = _restaurant_id AND r.claimed_by_owner_id = v_uid)
     OR public.is_team_member(v_uid, _restaurant_id)
     OR EXISTS (SELECT 1 FROM public.restaurant_managers rm
                WHERE rm.restaurant_id = _restaurant_id AND rm.user_id = v_uid
                  AND rm.accepted_at IS NOT NULL
                  AND rm.role IN ('editor'::manager_role, 'primary_owner'::manager_role))
  THEN
    v_allowed := true;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.restaurant_dishes
  SET is_signature = false, updated_at = now()
  WHERE restaurant_id = _restaurant_id AND is_signature = true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_signature_dish(_restaurant_id uuid, _rd_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT (
    public.has_role(v_uid, 'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = _restaurant_id AND r.claimed_by_owner_id = v_uid)
    OR public.is_team_member(v_uid, _restaurant_id)
    OR EXISTS (SELECT 1 FROM public.restaurant_managers rm
               WHERE rm.restaurant_id = _restaurant_id AND rm.user_id = v_uid AND rm.accepted_at IS NOT NULL
                 AND rm.role IN ('editor'::manager_role, 'primary_owner'::manager_role))
  ) THEN
    RAISE EXCEPTION 'Not authorized to set signature dish for this restaurant';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.restaurant_dishes
                 WHERE id = _rd_id AND restaurant_id = _restaurant_id AND status = 'approved_by_admin') THEN
    RAISE EXCEPTION 'Target dish is not an approved dish for this restaurant';
  END IF;
  IF (SELECT count(*) FROM public.restaurant_dishes WHERE restaurant_id = _restaurant_id AND is_signature AND id <> _rd_id)
     >= coalesce(public.signature_dish_limit(_restaurant_id), 1) THEN
    UPDATE public.restaurant_dishes SET is_signature = false, updated_at = now()
    WHERE restaurant_id = _restaurant_id AND is_signature AND id <> _rd_id;
  END IF;
  UPDATE public.restaurant_dishes SET is_signature = true, updated_at = now() WHERE id = _rd_id;
END $$;
