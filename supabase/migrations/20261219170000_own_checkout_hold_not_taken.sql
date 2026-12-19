-- An owner who closes Stripe without paying keeps a checkout hold for 35 minutes. That hold is
-- theirs: pp_hold replaces it when they try again. So the screens that show an owner how many
-- places are left on a page no longer count the owner's own hold. pp_taken (used by the checks
-- that hand out places) is unchanged. Idempotent: CREATE OR REPLACE only.

CREATE OR REPLACE FUNCTION public.pp_taken_by_others(p_kind text, p_page_slug text, p_restaurant uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.pp_taken(p_kind, p_page_slug)
       - (SELECT count(*) FROM public.package_checkout_holds h
           WHERE h.page_slug = p_page_slug AND h.kind = p_kind AND h.bid_id IS NULL AND h.reserved_until > now()
             AND h.restaurant_id = p_restaurant)::int
$$;
REVOKE ALL ON FUNCTION public.pp_taken_by_others(text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pp_taken_by_others(text, text, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.pp_page_status(p_kind text, p_page_slug text, p_restaurant uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE v_open int; v_high int; BEGIN IF NOT public.promo_can_manage(p_restaurant) THEN RAISE EXCEPTION 'Alleen de geverifieerde eigenaar' USING ERRCODE = '42501'; END IF; SELECT count(*), max(b.amount_cents) INTO v_open, v_high FROM public.pp_bids(p_kind, p_page_slug) b WHERE b.status = 'open'; RETURN jsonb_build_object('kind', p_kind, 'list_price_cents', public.pp_list_price(p_kind, p_page_slug), 'slots', public.pp_slots(p_kind), 'taken', public.pp_taken_by_others(p_kind, p_page_slug, p_restaurant), 'open_bids', coalesce(v_open, 0), 'highest_bid_cents', v_high, 'window_open', now() <= public.uitgelicht_window_end(), 'next_auction', (public.promo_quarter_end(current_date) + 1), 'my_bid', (SELECT to_jsonb(b) - 'user_id' FROM public.pp_bids(p_kind, p_page_slug) b WHERE b.restaurant_id = p_restaurant AND b.status IN ('open', 'won') LIMIT 1)); END $function$;

CREATE OR REPLACE FUNCTION public.uitgelicht_page_offers(p_slug text)
 RETURNS TABLE(page_slug text, dish_name text, "position" integer, total integer, searches_per_month numeric, places_left integer, list_price_cents integer, page_kind text, topplek_left integer, topplek_price_cents integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ WITH r AS (SELECT id, city_id FROM public.restaurants WHERE slug = p_slug AND is_active LIMIT 1), pages AS (SELECT p.slug, p.page_kind, s.subject FROM public.seo_landing_pages p, r, LATERAL public.page_subject(p.slug) s WHERE p.city_id = r.city_id AND p.is_active AND p.slug NOT LIKE 'gerecht-%' AND public.uitgelicht_page_eligible(p.slug) AND EXISTS (SELECT 1 FROM public.page_restaurant_ids(p.slug) x WHERE x.restaurant_id = r.id)) SELECT pg.slug, initcap(pg.subject), pos."position", coalesce(pos.total, public.landing_page_restaurant_count(pg.slug)), coalesce((SELECT d.searches_per_month FROM public.uitgelicht_page(pg.slug) g, public.promo_demand(g.city_id, g.dish_id) d WHERE g.dish_id IS NOT NULL), 0), greatest(0, public.pp_slots('uitgelicht') - public.pp_taken_by_others('uitgelicht', pg.slug, (SELECT id FROM r))), public.pp_list_price('uitgelicht', pg.slug), pg.page_kind, greatest(0, public.pp_slots('topplek') - public.pp_taken_by_others('topplek', pg.slug, (SELECT id FROM r))), public.pp_list_price('topplek', pg.slug) FROM pages pg LEFT JOIN public.restaurant_positions(p_slug) pos ON pos.page_slug = pg.slug ORDER BY pg.page_kind = 'dish' DESC, pos."position" NULLS LAST, 1 $function$;

CREATE OR REPLACE FUNCTION public.collection_place_offers(p_restaurant uuid)
 RETURNS TABLE(collection_slug text, title text, page_slug text, is_national boolean, city_name text, for_sale boolean, can_buy boolean, list_price_cents integer, founding_price_cents integer, places_left integer, holds_place boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.is_verified_owner(auth.uid(), p_restaurant)) THEN
    RAISE EXCEPTION 'Alleen de geverifieerde eigenaar' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  WITH mine AS (
    SELECT c.slug AS cslug, c.title AS ctitle, c.sort_order, ci.slug AS city_slug, ci.name AS cname
      FROM public.collection_entries e
      JOIN public.collections c ON c.id = e.collection_id AND c.is_active
      LEFT JOIN public.cities ci ON ci.id = e.city_id
     WHERE e.restaurant_id = p_restaurant
  ), pages AS (
    SELECT m.cslug, m.ctitle, m.sort_order, public.collection_page_slug(m.cslug, m.city_slug) AS ps, false AS nat, m.cname FROM mine m WHERE m.city_slug IS NOT NULL
    UNION ALL
    SELECT m.cslug, m.ctitle, m.sort_order, public.collection_page_slug(m.cslug, NULL), true, NULL FROM mine m
  )
  SELECT p.cslug, p.ctitle, p.ps, p.nat, p.cname,
         public.collection_page_eligible(p.ps),
         public.collection_page_member(p_restaurant, p.ps),
         public.pp_list_price('collectie', p.ps),
         public.collection_founding_price(p.ps),
         greatest(0, public.pp_slots('collectie') - public.pp_taken_by_others('collectie', p.ps, p_restaurant)),
         EXISTS (SELECT 1 FROM public.package_orders o WHERE o.restaurant_id = p_restaurant AND o.page_slug = p.ps
                  AND o.package = 'collectieplek' AND public.founding_partner_live(o.status))
    FROM pages p
   ORDER BY p.sort_order, p.cslug, p.nat;
END $function$;
