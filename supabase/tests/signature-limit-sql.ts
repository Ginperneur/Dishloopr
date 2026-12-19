import { PGlite } from "npm:@electric-sql/pglite@0.2.17";
// Checks the "Bekend om" limit (20261219100000): one dish free, five with Pro, five for admins,
// the old one-per-restaurant index gone, and only one left after Pro ends.
// Usage from the repo root: deno run -A --config supabase/tests/deno.json supabase/tests/signature-limit-sql.ts
const repo = Deno.args[0] ?? ".";
const db = new PGlite();
await db.exec(await Deno.readTextFile(new URL("./stubs.sql", import.meta.url)));
await db.exec(`
  ALTER TABLE restaurants ADD COLUMN owner_pro_override boolean DEFAULT false;
  DROP TABLE restaurant_dishes;
  CREATE TABLE restaurant_dishes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), restaurant_id uuid, dish_id uuid, status text DEFAULT 'approved_by_admin',
    is_signature boolean NOT NULL DEFAULT false, updated_at timestamptz DEFAULT clock_timestamp());
  CREATE UNIQUE INDEX uniq_signature_per_restaurant ON restaurant_dishes (restaurant_id) WHERE is_signature;
  CREATE TYPE app_role AS ENUM ('admin', 'moderator', 'user');
  CREATE TYPE manager_role AS ENUM ('viewer', 'editor', 'finance', 'primary_owner');
  CREATE TABLE restaurant_managers (restaurant_id uuid, user_id uuid, role manager_role, accepted_at timestamptz);
  CREATE FUNCTION has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT has_role(_user_id, _role::text) $$;
  CREATE FUNCTION is_moderator_or_admin(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS
    $$ SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = _user_id AND role IN ('admin', 'moderator')) $$;
`);
await db.exec(await Deno.readTextFile(`${repo}/supabase/migrations/20261219100000_signature_dish_limit.sql`));
await db.exec(await Deno.readTextFile(`${repo}/supabase/migrations/20261219100000_signature_dish_limit.sql`)); // twice: idempotent

const OWNER = "00000000-0000-0000-0000-0000000000a1", ADMIN = "00000000-0000-0000-0000-0000000000a2";
const FREE = "00000000-0000-0000-0000-000000000101", PRO = "00000000-0000-0000-0000-000000000102", GIFT = "00000000-0000-0000-0000-000000000103";
await db.exec(`
  INSERT INTO auth.users VALUES ('${OWNER}'), ('${ADMIN}');
  INSERT INTO user_roles VALUES ('${ADMIN}', 'admin');
  INSERT INTO restaurants (id, name, slug, claimed_by_owner_id, owner_tier, owner_pro_override) VALUES
    ('${FREE}', 'Gratis', 'gratis', '${OWNER}', 'basic', false),
    ('${PRO}', 'Pro', 'pro', '${OWNER}', 'pro', false),
    ('${GIFT}', 'Cadeau', 'cadeau', '${OWNER}', 'basic', true);
  INSERT INTO restaurant_dishes (restaurant_id) SELECT r FROM unnest(ARRAY['${FREE}','${PRO}','${GIFT}']::uuid[]) r, generate_series(1, 7);
`);
const as = (uid: string | null) => db.exec(`DELETE FROM test_ctx; INSERT INTO test_ctx VALUES (${uid ? `'${uid}'` : "NULL"}, '${uid ? "authenticated" : "service_role"}');`);
const ids = async (r: string) => (await db.query<{ id: string }>(`SELECT id FROM restaurant_dishes WHERE restaurant_id = $1 ORDER BY id`, [r])).rows.map(x => x.id);
const star = async (id: string, on = true) => { try { await db.query(`UPDATE restaurant_dishes SET is_signature = $2 WHERE id = $1`, [id, on]); return true; } catch (e) { return String((e as Error).message); } };
const count = async (r: string) => (await db.query<{ n: number }>(`SELECT count(*)::int n FROM restaurant_dishes WHERE restaurant_id = $1 AND is_signature`, [r])).rows[0].n;

let ok = true;
const check = (label: string, pass: boolean, got?: unknown) => { ok &&= pass; console.log(pass ? "PASS" : "FAIL", label, pass ? "" : JSON.stringify(got)); };

const idx = (await db.query(`SELECT 1 FROM pg_indexes WHERE indexname = 'uniq_signature_per_restaurant'`)).rows.length;
check("old one-per-restaurant index is gone", idx === 0, idx);

await as(OWNER);
const f = await ids(FREE), p = await ids(PRO), g = await ids(GIFT);
check("free: first star works", await star(f[0]) === true);
const second = await star(f[1]);
check("free: second star refused with the limit", typeof second === "string" && second.includes("signature_limit:1"), second);
check("free: unstar and star another works", await star(f[0], false) === true && await star(f[1]) === true && await count(FREE) === 1);
for (const id of p.slice(0, 5)) await star(id);
check("pro: five stars work", await count(PRO) === 5, await count(PRO));
const sixth = await star(p[5]);
check("pro: sixth star refused", typeof sixth === "string" && sixth.includes("signature_limit:5"), sixth);
for (const id of g.slice(0, 5)) await star(id);
check("complimentary Pro counts as Pro", await count(GIFT) === 5, await count(GIFT));
const ins = await db.query(`INSERT INTO restaurant_dishes (restaurant_id, is_signature) VALUES ($1, true)`, [FREE]).then(() => true, e => String(e.message));
check("free: inserting a second signature row is refused too", typeof ins === "string" && ins.includes("signature_limit"), ins);

await as(ADMIN);
for (const id of f.slice(2, 6)) await star(id);
check("admin: five for a free restaurant", await count(FREE) === 5, await count(FREE));
check("admin: not six", typeof await star(f[6]) === "string");

await as(null);
await db.exec(`UPDATE restaurants SET owner_tier = 'basic' WHERE id = '${PRO}'`);
const kept = (await db.query<{ id: string }>(`SELECT id FROM restaurant_dishes WHERE restaurant_id = $1 AND is_signature`, [PRO])).rows.map(x => x.id);
check("Pro ends: one star left, the longest-standing", kept.length === 1 && kept[0] === p[0], kept);
await db.exec(`UPDATE restaurants SET owner_pro_override = false WHERE id = '${GIFT}'`);
check("complimentary Pro ends: one star left", await count(GIFT) === 1, await count(GIFT));
await db.exec(`UPDATE restaurants SET name = 'Gratis 2' WHERE id = '${FREE}'`);
check("other restaurant edits leave stars alone", await count(FREE) === 5, await count(FREE));

// set_signature_dish: replaces on a free restaurant, adds on Pro.
await db.exec(`UPDATE restaurants SET owner_tier = 'pro' WHERE id = '${PRO}'`);
await as(OWNER);
await db.query(`SELECT set_signature_dish($1, $2)`, [PRO, p[3]]);
check("set_signature_dish adds on Pro", await count(PRO) === 2, await count(PRO));
await db.query(`UPDATE restaurant_dishes SET is_signature = false WHERE restaurant_id = $1`, [GIFT]);
await db.query(`SELECT set_signature_dish($1, $2)`, [GIFT, g[1]]);
await db.query(`SELECT set_signature_dish($1, $2)`, [GIFT, g[2]]);
const giftStars = (await db.query<{ id: string }>(`SELECT id FROM restaurant_dishes WHERE restaurant_id = $1 AND is_signature`, [GIFT])).rows.map(x => x.id);
check("set_signature_dish replaces on a free restaurant", giftStars.length === 1 && giftStars[0] === g[2], giftStars);
Deno.exit(ok ? 0 : 1);
