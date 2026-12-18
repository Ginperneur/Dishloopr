-- restaurant_positions hit the anon statement timeout (57014) for some restaurants in large cities, which
-- emptied the invite page. The old version searched every restaurant's menu again for each dish page, so
-- the cost grew with pages x dish group size. This version reads the city's menus once and joins the pages
-- to that set. Same inputs, same rows, same order (checked by supabase/tests/restaurant-positions-sql.ts).
-- Idempotent: CREATE OR REPLACE only, no schema change.
CREATE OR REPLACE FUNCTION public.restaurant_positions(p_slug text)
RETURNS TABLE(page_slug text, dish_name text, "position" integer, total integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
WITH r AS (
  SELECT id, city_id, coalesce(rating, 0) rt FROM restaurants WHERE slug = p_slug AND is_active = true LIMIT 1
), city AS MATERIALIZED (
  -- Every active restaurant in the city with each dish key it serves, read once.
  SELECT DISTINCT rs.id, coalesce(rs.rating, 0) rt, d.canonical_slug AS canon, d.dish_group
  FROM r
  JOIN restaurants rs ON rs.city_id = r.city_id AND rs.is_active = true
  JOIN restaurant_dishes rd ON rd.restaurant_id = rs.id AND rd.status IN ('approved_by_admin', 'verified_by_owner')
  JOIN dishes d ON d.id = rd.dish_id
), own AS (
  SELECT DISTINCT d.canonical_slug AS canon, d.dish_group
  FROM restaurant_dishes rd JOIN dishes d ON d.id = rd.dish_id JOIN r ON r.id = rd.restaurant_id
  WHERE rd.status IN ('approved_by_admin', 'verified_by_owner')
), pages AS (
  SELECT p.slug AS page_slug, d.name AS dish_name,
         coalesce(d.canonical_slug, d.slug) AS canon,
         coalesce(coalesce(d.canonical_slug, d.slug) = d.dish_group, false) AS is_hub
  FROM seo_landing_pages p
  JOIN dishes d ON d.id = p.dish_id
  JOIN r ON r.city_id = p.city_id
  WHERE p.is_active = true AND p.page_kind = 'dish' AND p.slug NOT LIKE 'gerecht-%'
    AND (d.canonical_slug IS NULL OR d.canonical_slug = d.slug)
), mine AS (
  SELECT pg.* FROM pages pg
  WHERE (pg.is_hub AND EXISTS (SELECT 1 FROM own o WHERE o.dish_group = pg.canon))
     OR (NOT pg.is_hub AND EXISTS (SELECT 1 FROM own o WHERE o.canon = pg.canon))
), comp AS (
  -- Hub pages match on the dish group, other pages on the canonical dish. UNION keeps each restaurant
  -- once per page, like the DISTINCT in the old per-page subquery (page slugs are unique).
  SELECT pg.page_slug, pg.dish_name, c.id, c.rt FROM mine pg JOIN city c ON c.dish_group = pg.canon WHERE pg.is_hub
  UNION
  SELECT pg.page_slug, pg.dish_name, c.id, c.rt FROM mine pg JOIN city c ON c.canon = pg.canon WHERE NOT pg.is_hub
)
SELECT c.page_slug, min(c.dish_name),
  (count(*) FILTER (WHERE c.rt > r.rt OR (c.rt = r.rt AND c.id < r.id)) + 1)::int,
  count(*)::int
FROM comp c, r
GROUP BY c.page_slug
HAVING bool_or(c.id = r.id)
ORDER BY 3, 4 DESC, 1
LIMIT 50;
$$;
REVOKE ALL ON FUNCTION public.restaurant_positions(text) FROM public;
GRANT EXECUTE ON FUNCTION public.restaurant_positions(text) TO anon, authenticated, service_role;
