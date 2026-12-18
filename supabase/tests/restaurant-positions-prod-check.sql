-- Read-only check of 20261218120000 on production data, BEFORE applying it. Run as one script in the
-- Supabase SQL editor (or psql). It changes nothing: the new version is created as a temporary function
-- (pg_temp, gone when the session ends) and compared with the live public.restaurant_positions.
-- Sample: la-piazza-centrale (timed out on 18-12-2026), the 30 active restaurants with the most dishes in
-- the three largest cities, and 30 random active restaurants. Can take a few minutes: the old version is
-- the slow one. Expected result: verschillend = 0 and nieuw_max_ms well under 3000 (the anon timeout).
-- The function body below is a copy of the migration; keep both the same.
SET statement_timeout = '15min';

CREATE FUNCTION pg_temp.rp_new(p_slug text)
RETURNS TABLE(page_slug text, dish_name text, "position" integer, total integer)
LANGUAGE sql STABLE AS $$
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

CREATE TEMP TABLE rp_sample AS
  (SELECT slug FROM restaurants WHERE slug = 'la-piazza-centrale' AND is_active)
  UNION
  (SELECT r.slug FROM restaurants r
    JOIN restaurant_dishes rd ON rd.restaurant_id = r.id AND rd.status IN ('approved_by_admin', 'verified_by_owner')
   WHERE r.is_active AND r.city_id IN (
     SELECT city_id FROM restaurants WHERE is_active AND city_id IS NOT NULL GROUP BY city_id ORDER BY count(*) DESC LIMIT 3)
   GROUP BY r.slug ORDER BY count(*) DESC LIMIT 30)
  UNION
  (SELECT slug FROM restaurants WHERE is_active ORDER BY random() LIMIT 30);

CREATE TEMP TABLE rp_result (slug text, same boolean, rows_old int, old_ms numeric, new_ms numeric);
DO $$
DECLARE s record; t0 timestamptz; o text; n text; ms_old numeric; c int;
BEGIN
  FOR s IN SELECT slug FROM rp_sample LOOP
    t0 := clock_timestamp();
    SELECT string_agg(row(x.*)::text, ';'), count(*) INTO o, c FROM public.restaurant_positions(s.slug) x;
    ms_old := extract(epoch FROM clock_timestamp() - t0) * 1000;
    t0 := clock_timestamp();
    SELECT string_agg(row(x.*)::text, ';') INTO n FROM pg_temp.rp_new(s.slug) x;
    INSERT INTO rp_result VALUES (s.slug, o IS NOT DISTINCT FROM n, c, ms_old, extract(epoch FROM clock_timestamp() - t0) * 1000);
  END LOOP;
END $$;

SELECT count(*) AS vergeleken,
  count(*) FILTER (WHERE NOT same) AS verschillend,
  count(*) FILTER (WHERE rows_old > 0) AS met_posities,
  round(avg(old_ms)) AS oud_gem_ms, round(max(old_ms)) AS oud_max_ms,
  round(avg(new_ms)) AS nieuw_gem_ms, round(max(new_ms)) AS nieuw_max_ms,
  string_agg(slug, ', ') FILTER (WHERE NOT same) AS afwijkende_slugs
FROM rp_result;
