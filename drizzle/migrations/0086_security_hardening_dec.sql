CREATE OR REPLACE FUNCTION public.admin_apply_restaurant_categorization(_data jsonb)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _count integer;
  _uid uuid := auth.uid();
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND (_uid IS NULL OR NOT public.has_role(_uid, 'admin')) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  WITH src AS (
    SELECT (e->>'id')::uuid AS id,
      CASE WHEN e ? 'cuisines'      THEN ARRAY(SELECT jsonb_array_elements_text(e->'cuisines'))      END AS cuisines,
      CASE WHEN e ? 'ambience_tags' THEN ARRAY(SELECT jsonb_array_elements_text(e->'ambience_tags')) END AS ambience_tags,
      CASE WHEN e ? 'concepts'      THEN ARRAY(SELECT jsonb_array_elements_text(e->'concepts'))      END AS concepts,
      CASE WHEN e ? 'experiences'   THEN ARRAY(SELECT jsonb_array_elements_text(e->'experiences'))   END AS experiences,
      CASE WHEN e ? 'meal_types'    THEN ARRAY(SELECT jsonb_array_elements_text(e->'meal_types'))    END AS meal_types
    FROM jsonb_array_elements(_data) AS e
  ), upd AS (
    UPDATE public.restaurants r SET
      cuisines = COALESCE(s.cuisines, r.cuisines), ambience_tags = COALESCE(s.ambience_tags, r.ambience_tags),
      concepts = COALESCE(s.concepts, r.concepts), experiences = COALESCE(s.experiences, r.experiences),
      meal_types = COALESCE(s.meal_types, r.meal_types), updated_at = now()
    FROM src s WHERE r.id = s.id RETURNING 1
  )
  SELECT count(*) INTO _count FROM upd;
  RETURN _count;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.admin_apply_restaurant_categorization(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_apply_restaurant_categorization(jsonb) TO authenticated, service_role;

-- Current owner only: a retained manager row of a former owner no longer counts.
CREATE OR REPLACE FUNCTION public.is_verified_owner(_user_id uuid, _restaurant_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.restaurant_managers
    WHERE restaurant_id = _restaurant_id AND user_id = _user_id AND role = 'primary_owner'
  )
  AND EXISTS (
    SELECT 1 FROM public.restaurants
    WHERE id = _restaurant_id AND claim_status = 'verified_owner' AND claimed_by_owner_id = _user_id
  );
$function$;

-- Pro-only analytics gate
CREATE OR REPLACE FUNCTION public.owner_pro_analytics_allowed(p_restaurant_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT coalesce(auth.role(), '') = 'service_role'
      OR (auth.uid() IS NOT NULL AND (
            public.has_role(auth.uid(), 'admin')
            OR (public.is_verified_owner(auth.uid(), p_restaurant_id)
                AND EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = p_restaurant_id
                            AND (coalesce(r.owner_tier, '') = 'pro' OR coalesce(r.owner_pro_override, false))))));
$function$;
REVOKE EXECUTE ON FUNCTION public.owner_pro_analytics_allowed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_pro_analytics_allowed(uuid) TO authenticated, service_role;

DO $$
DECLARE f record; d text;
BEGIN
  FOR f IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('owner_term_funnel','owner_position_history','owner_missed_demand',
      'owner_price_benchmark','get_owner_funnel_anomalies','owner_search_hours','owner_lost_to_competitor',
      'owner_stats_between','owner_dish_daily','get_owner_historical_benchmark','get_owner_attribution',
      'get_owner_funnel','get_search_term_heatmap')
  LOOP
    d := pg_get_functiondef(f.oid);
    d := replace(d, 'public.owner_analytics_allowed(', 'public.owner_pro_analytics_allowed(');
    d := regexp_replace(d, '([^_.])owner_analytics_allowed\(', '\1public.owner_pro_analytics_allowed(', 'g');
    EXECUTE d;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.can_create_claim(_user_id uuid)
 RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _limit_record user_claim_limits%ROWTYPE;
  _max_unverified_claims INTEGER := 2;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role'
     AND (auth.uid() IS NULL OR (auth.uid() <> _user_id AND NOT public.has_role(auth.uid(), 'admin'))) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _limit_record FROM public.user_claim_limits WHERE user_id = _user_id;
  IF NOT FOUND THEN RETURN true; END IF;
  IF _limit_record.is_blocked AND (_limit_record.blocked_until IS NULL OR _limit_record.blocked_until > now()) THEN
    RETURN false;
  END IF;
  IF _limit_record.active_unverified_claims >= _max_unverified_claims THEN RETURN false; END IF;
  RETURN true;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.can_create_claim(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_create_claim(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.collection_bundle_allowance(p_restaurant uuid)
 RETURNS TABLE(allowed integer, used integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT coalesce((SELECT sum(CASE o.package WHEN 'dominant' THEN 2 ELSE 1 END)::int FROM public.package_orders o
                    WHERE o.restaurant_id = p_restaurant AND o.package IN ('groei', 'dominant') AND public.founding_partner_live(o.status)), 0),
         (SELECT count(*)::int FROM public.package_orders o
           WHERE o.restaurant_id = p_restaurant AND o.package = 'collectieplek' AND o.bundle_order_id IS NOT NULL
             AND public.founding_partner_live(o.status))
  WHERE coalesce(auth.role(), '') = 'service_role'
     OR (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.is_verified_owner(auth.uid(), p_restaurant)))
$function$;
REVOKE EXECUTE ON FUNCTION public.collection_bundle_allowance(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.collection_bundle_allowance(uuid) TO authenticated, service_role;

-- Paid tags are activated only by the payment webhook (service role)
DROP POLICY IF EXISTS "Owners can insert own tag subscriptions" ON public.restaurant_tag_subscriptions;
DROP POLICY IF EXISTS "Owners can update own tag subscriptions" ON public.restaurant_tag_subscriptions;
CREATE POLICY "Admins can update tag subscriptions" ON public.restaurant_tag_subscriptions
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.food_match_sessions ALTER COLUMN share_code SET DEFAULT replace(gen_random_uuid()::text, '-', '');