import { PGlite } from "npm:@electric-sql/pglite@0.2.17";
// Checks that the faster restaurant_positions (20261218120000) returns exactly what the previous version
// (20261119100000) returned: same pages, positions, totals and order, for every restaurant.
// Usage from the repo root: deno run -A --config supabase/tests/deno.json supabase/tests/restaurant-positions-same-sql.ts
const repo = Deno.args[0] ?? ".";
const fn = async (file: string, name: string) => {
  const sql = await Deno.readTextFile(`${repo}/supabase/migrations/${file}`);
  const body = sql.match(/CREATE OR REPLACE FUNCTION public\.restaurant_positions\(p_slug text\)[\s\S]*?\n\$\$;/);
  if (!body) throw new Error(`restaurant_positions not found in ${file}`);
  return body[0].replace("public.restaurant_positions(", `public.${name}(`);
};

const db = new PGlite();
await db.exec(`
  CREATE TABLE dishes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text, slug text UNIQUE, canonical_slug text, dish_group text);
  CREATE TABLE restaurants (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text UNIQUE, city_id int, rating numeric, is_active boolean);
  CREATE TABLE restaurant_dishes (restaurant_id uuid, dish_id uuid, status text);
  CREATE TABLE seo_landing_pages (slug text UNIQUE, dish_id uuid, city_id int, is_active boolean, page_kind text);
  SELECT setseed(0.7);
  -- 6 hub groups, 150 member dishes: canonical, variants of another member, no canonical slug, no group.
  INSERT INTO dishes (name, slug, canonical_slug, dish_group)
    SELECT 'Groep ' || g, 'groep-' || g, 'groep-' || g, 'groep-' || g FROM generate_series(1, 6) g;
  INSERT INTO dishes (name, slug, canonical_slug, dish_group)
    SELECT 'Gerecht ' || i, 'dish-' || i,
      CASE WHEN i % 10 < 7 THEN 'dish-' || i WHEN i % 10 < 9 THEN 'dish-' || greatest(1, i - i % 10) END,
      CASE WHEN i % 7 <> 0 THEN 'groep-' || (1 + i % 6) END
    FROM generate_series(1, 150) i;
  -- 3 cities, ratings with ties and NULLs, some inactive restaurants.
  INSERT INTO restaurants (slug, city_id, rating, is_active)
    SELECT 'r-' || c || '-' || n, c, CASE WHEN random() < 0.1 THEN NULL ELSE round((3 + random() * 2)::numeric, 1) END, random() > 0.08
    FROM generate_series(1, 3) c, generate_series(1, CASE c WHEN 1 THEN 150 ELSE 60 END) n;
  UPDATE restaurants SET is_active = true WHERE slug = 'r-1-1';
  INSERT INTO restaurant_dishes (restaurant_id, dish_id, status)
    SELECT r.id, d.id, (ARRAY['approved_by_admin', 'verified_by_owner', 'pending', 'rejected'])[1 + floor(random() * 4)::int]
    FROM restaurants r CROSS JOIN LATERAL (SELECT dd.id FROM dishes dd WHERE abs(hashtext(r.slug || dd.slug)) % 5 = 0 OR r.slug = 'r-1-1') d;
  -- Dish pages, plus pages that must be ignored: inactive, another kind, gerecht-* slugs, variant dishes.
  INSERT INTO seo_landing_pages (slug, dish_id, city_id, is_active, page_kind)
    SELECT d.slug || '-c' || c, d.id, c, random() > 0.05, CASE WHEN random() < 0.05 THEN 'cuisine' ELSE 'dish' END
    FROM dishes d, generate_series(1, 3) c;
  INSERT INTO seo_landing_pages (slug, dish_id, city_id, is_active, page_kind)
    SELECT 'gerecht-' || d.slug, d.id, 1, true, 'dish' FROM dishes d WHERE d.slug LIKE 'dish-1%';
`);
// The migration grants to these roles; PGlite starts without them.
await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
await db.exec(await fn("20261119100000_paid_visibility.sql", "restaurant_positions_old"));
await db.exec(await Deno.readTextFile(`${repo}/supabase/migrations/20261218120000_restaurant_positions_city_scan.sql`));

const rows = (await db.query<{ slug: string; active: boolean | null; old: string | null; new: string | null }>(`
  SELECT s.slug, s.is_active AS active,
    (SELECT string_agg(row(x.*)::text, ';') FROM restaurant_positions_old(s.slug) x) AS old,
    (SELECT string_agg(row(x.*)::text, ';') FROM restaurant_positions(s.slug) x) AS new
  FROM (SELECT slug, is_active FROM restaurants UNION ALL SELECT 'bestaat-niet', NULL) s`)).rows;

let ok = true;
const check = (label: string, pass: boolean, got?: unknown) => { ok &&= pass; console.log(pass ? "PASS" : "FAIL", label, pass ? "" : JSON.stringify(got)); };
const diff = rows.filter(r => r.old !== r.new);
check(`same rows and order for all ${rows.length} slugs`, diff.length === 0, diff.slice(0, 3));
const withPositions = rows.filter(r => r.new).length;
check("most active restaurants have positions", withPositions > 150, withPositions);
check("the 50-row limit is reached", rows.some(r => (r.new ?? "").split(";").length === 50));
check("inactive and unknown slugs return nothing", rows.filter(r => r.active !== true).every(r => r.new === null));
check("hub pages and dish pages are both covered", rows.some(r => (r.new ?? "").includes("(groep-")) && rows.some(r => (r.new ?? "").includes("(dish-")));
Deno.exit(ok ? 0 : 1);
