import { PGlite } from "npm:@electric-sql/pglite@0.2.17";
import { REVIEW_REASONS } from "../functions/_shared/reviewReasons.ts";
// Checks 20270102100000_fair_reviews.sql: nobody reviews their own restaurant, owners report but never
// remove, removing needs a fixed reason, guests delete their own review, and the queues count what waits.
// Usage from the repo root: deno run -A --config supabase/tests/deno.json supabase/tests/fair-reviews-sql.ts
const repo = Deno.args[0] ?? ".";
const db = new PGlite();
await db.exec(await Deno.readTextFile(new URL("./stubs.sql", import.meta.url)));
await db.exec(`
  CREATE TYPE public.app_role AS ENUM ('admin','user','owner','moderator');
  CREATE TYPE public.review_status AS ENUM ('published','pending','flagged');
  CREATE FUNCTION public.has_role(uuid, public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT public.has_role($1, $2::text) $$;
  CREATE FUNCTION public.is_moderator_or_admin(_u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _u AND role IN ('admin','moderator')) $$;
  CREATE FUNCTION public.guard_is_restricted_mod() RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT current_user IN ('authenticated', 'anon') AND NOT coalesce(public.is_moderator_or_admin(auth.uid()), false) $$;
  DROP TABLE public.reviews;
  CREATE TABLE public.reviews (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), restaurant_id uuid, user_id uuid, rating int NOT NULL DEFAULT 1, title text, body text,
    photos text[], tag_votes jsonb, suggested_tags text[], dishes_eaten uuid[], status public.review_status NOT NULL DEFAULT 'published', is_verified boolean DEFAULT false,
    owner_response text, owner_response_at timestamptz, about_restaurant boolean DEFAULT true, service_rating smallint, atmosphere_rating smallint, value_rating smallint,
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  CREATE TABLE public.restaurant_managers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), restaurant_id uuid, user_id uuid, accepted_at timestamptz);
  CREATE TABLE public.restaurant_team_members (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), restaurant_id uuid, user_id uuid, status text DEFAULT 'pending');
  ALTER TABLE restaurant_dishes ADD COLUMN created_at timestamptz DEFAULT now();
  ALTER TABLE restaurants ADD COLUMN needs_manual_review boolean;
  CREATE TABLE restaurant_pending_edits (status text, created_at timestamptz);
  CREATE TABLE restaurant_claims (status text, created_at timestamptz);
  CREATE TABLE claim_requests (status text, created_at timestamptz);
  CREATE TABLE contact_messages (status text, created_at timestamptz);
  CREATE TABLE support_conversations (escalated boolean, resolved_at timestamptz, created_at timestamptz);
  CREATE TABLE outreach_replies (status text, received_at timestamptz, actie_afgerond_op timestamptz, categorie text);
  CREATE TABLE newsletter_placements (status text, created_at timestamptz);
  CREATE TABLE package_orders (package text, fulfillment_status text, created_at timestamptz);
  CREATE TABLE restaurant_tag_requests (status text, created_at timestamptz);
  CREATE TABLE restaurant_suggestions (status text, created_at timestamptz);
  CREATE TABLE restaurant_events (promotion_status text, is_active boolean, created_at timestamptz);
  CREATE TABLE restaurant_optout_requests (status text, created_at timestamptz);
  CREATE TABLE discovery_results (status text, discovered_at timestamptz);
  ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
  CREATE POLICY a ON public.reviews FOR SELECT USING (status = 'published');
  CREATE POLICY b ON public.reviews FOR SELECT USING (user_id = auth.uid());
  CREATE POLICY c ON public.reviews FOR INSERT WITH CHECK (user_id = auth.uid());
  CREATE POLICY d ON public.reviews FOR UPDATE USING (user_id = auth.uid());
  CREATE POLICY e ON public.reviews FOR UPDATE USING (EXISTS (SELECT 1 FROM restaurants r WHERE r.id = restaurant_id AND r.claimed_by_owner_id = auth.uid()));
  CREATE POLICY f ON public.reviews FOR ALL USING (public.is_moderator_or_admin(auth.uid()));
  GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
  GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
  ALTER ROLE service_role BYPASSRLS;
`);
const sql = await Deno.readTextFile(`${repo}/supabase/migrations/20270102100000_fair_reviews.sql`);
await db.exec(sql); await db.exec(sql);
await db.exec(`DROP TRIGGER IF EXISTS guard_review_write ON public.reviews;
  CREATE TRIGGER guard_review_write BEFORE INSERT OR UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.guard_review_write();`);

let ok = true;
const check = (l: string, p: boolean, g?: unknown) => { ok &&= p; console.log(p ? "PASS" : "FAIL", l, p ? "" : JSON.stringify(g)); };
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const as = async (role: string, uid: string | null) => {
  await db.exec(`RESET ROLE; DELETE FROM test_ctx; INSERT INTO test_ctx VALUES (${uid ? `'${uid}'` : "NULL"}, '${role}'); SET ROLE ${role};`);
};
const sup = () => db.exec("RESET ROLE");
const err = async (q: string) => { try { await db.query(q); return ""; } catch (e) { return String(e); } };
const one = async <T>(q: string) => (await db.query<{ v: T }>(q)).rows[0]?.v;
const count = (q: string) => one<number>(`SELECT count(*)::int v FROM ${q}`);

const OWN = id(1), STAFF = id(2), GUEST = id(3), GUEST2 = id(4), MOD = id(5), LATER = id(6), R = id(100), R2 = id(101);
await db.exec(`INSERT INTO auth.users (id) VALUES ('${OWN}'), ('${STAFF}'), ('${GUEST}'), ('${GUEST2}'), ('${MOD}'), ('${LATER}');
  INSERT INTO user_roles VALUES ('${MOD}', 'moderator'), ('${id(9)}', 'admin');
  INSERT INTO restaurants (id, name, slug, claimed_by_owner_id) VALUES ('${R}', 'Zaak', 'zaak', '${OWN}'), ('${R2}', 'Ander', 'ander', NULL);
  INSERT INTO restaurant_team_members (restaurant_id, user_id, status) VALUES ('${R}', '${STAFF}', 'accepted');`);
const ins = (n: number, r: string, u: string) => `INSERT INTO reviews (id, restaurant_id, user_id, rating, body) VALUES ('${id(n)}', '${r}', '${u}', 1, 'Koud eten')`;

// 1. Own restaurant
await as("authenticated", OWN);
check("owner cannot review the own restaurant", (await err(ins(900, R, OWN))).includes("eigen restaurant"));
check("owner can review another restaurant", (await err(ins(901, R2, OWN))) === "");
await as("authenticated", STAFF);
check("team member cannot either (also without Pro)", (await err(ins(900, R, STAFF))).includes("eigen restaurant"));
await as("authenticated", GUEST);
check("guest can post a 1 star review", (await err(ins(910, R, GUEST))) === "");
await as("authenticated", GUEST2); await db.exec(ins(911, R, GUEST2));
await as("authenticated", LATER); await db.exec(ins(912, R2, LATER));
await sup(); await db.exec(`UPDATE restaurants SET claimed_by_owner_id = '${LATER}' WHERE id = '${R2}'`);
check("taking over a restaurant hides only your own review", (await one<string>(`SELECT removed_reason v FROM reviews WHERE id = '${id(912)}'`)) === "belangenconflict"
  && (await one<string>(`SELECT status::text v FROM reviews WHERE id = '${id(901)}'`)) === "published");

// 2. Reports
await as("authenticated", OWN);
await db.query(`DELETE FROM reviews WHERE id = '${id(910)}'`);
await db.query(`UPDATE reviews SET status = 'flagged', body = 'weg', removed_reason = 'nep', owner_response = 'Sorry' WHERE id = '${id(910)}'`);
await sup();
const r910 = (await db.query<Record<string, unknown>>(`SELECT status::text, body, removed_reason, owner_response FROM reviews WHERE id = '${id(910)}'`)).rows[0];
check("owner cannot delete, hide or rewrite a guest review, only answer", r910?.status === "published" && r910.body === "Koud eten" && r910.removed_reason === null && r910.owner_response === "Sorry", r910);
await as("authenticated", OWN);
check("a low score is not a reason", (await err(`SELECT report_review('${id(910)}', 'negatief')`)).includes("Kies een reden"));
check("onrechtmatig needs an explanation", (await err(`SELECT report_review('${id(910)}', 'onrechtmatig')`)).includes("Leg uit"));
check("owner can report with a reason", (await err(`SELECT report_review('${id(910)}', 'nep', 'Nooit geweest')`)) === "");
check("but only once", (await err(`SELECT report_review('${id(910)}', 'privacy')`)).includes("al gemeld"));
check("a reported review stays visible", (await count(`reviews WHERE id = '${id(910)}'`)) === 1);
check("reporter cannot write the table directly", (await err(`UPDATE review_reports SET status = 'removed'`)).includes("permission denied"));
check("reporter cannot decide", (await err(`SELECT moderate_review('${id(910)}', true, 'nep')`)).includes("Alleen moderators"));
await as("anon", null);
check("visitor can report with an email for the outcome", (await err(`SELECT report_review('${id(910)}', 'beledigend', NULL, 'Bezoeker@Example.test')`)) === "");
check("visitor email is checked", (await err(`SELECT report_review('${id(910)}', 'nep', NULL, 'geen-adres')`)).includes("geldig"));
check("visitor cannot read reports", (await err(`SELECT * FROM review_reports`)).includes("permission denied"));
check("visitor cannot decide", (await err(`SELECT moderate_review('${id(910)}', true, 'nep')`)) !== "");
for (let i = 0; i < 4; i++) await db.query(`SELECT report_review('${id(911)}', 'nep')`);
await db.query(`SELECT report_review('${id(911)}', 'nep')`);
check("at most 5 open anonymous reports per review", (await err(`SELECT report_review('${id(911)}', 'nep')`)).includes("al gemeld"));
await as("authenticated", GUEST);
check("author deletes instead of reporting", (await err(`SELECT report_review('${id(910)}', 'nep')`)).includes("zelf verwijderen"));
check("author does not see who reported", (await count("review_reports")) === 0);
await as("authenticated", OWN);
check("owner sees only the own report", (await count("review_reports")) === 1);

// 5. Queue, before deciding: 910 and 911 are reported, 912 is removed, 920 is held by the AI check.
await sup(); await db.exec(`INSERT INTO reviews (id, restaurant_id, user_id, status) VALUES ('${id(920)}', '${R}', '${GUEST2}', 'flagged')`);
check("queue counts each review once and skips removed ones", (await count("review_queue()")) === 3);
check("digest uses the same count", (await one<number>(`SELECT open_count v FROM admin_digest() WHERE key = 'reviews'`)) === 3);
await as("authenticated", id(9));
check("Vandaag uses the same count", (await one<number>(`SELECT (admin_queue_snapshot()->'reviews'->>'count')::int v`)) === 3);
check("queue itself is not public", (await err("SELECT * FROM review_queue()")).includes("permission denied"));

// 3. Decision
await as("authenticated", MOD);
check("removing without a reason is refused", (await err(`SELECT moderate_review('${id(910)}', true)`)).includes("Kies een reden"));
type Out = { restaurant: string; author_id: string | null; reports: { reporter_id: string | null; reporter_email: string | null }[] };
const removed = await one<Out>(`SELECT moderate_review('${id(910)}', true, 'beledigend') v`);
check("removing returns both reporters and the author", removed.restaurant === "Zaak" && removed.author_id === GUEST && removed.reports.length === 2
  && removed.reports.some((r) => r.reporter_id === OWN) && removed.reports.some((r) => r.reporter_email === "bezoeker@example.test"), removed);
const again = await one<Out>(`SELECT moderate_review('${id(910)}', true, 'beledigend') v`);
check("a second click mails nobody", again.author_id === null && again.reports.length === 0, again);
const kept = await one<Out>(`SELECT moderate_review('${id(911)}', false) v`);
check("keeping leaves it online and never names the author", kept.author_id === null && kept.reports.length === 5 && (await one<string>(`SELECT status::text v FROM reviews WHERE id = '${id(911)}'`)) === "published", kept);
await db.query(`SELECT moderate_review('${id(910)}', false)`);
check("a removal can be undone", (await one<string>(`SELECT coalesce(removed_reason, status::text) v FROM reviews WHERE id = '${id(910)}'`)) === "published");

// 4. Own review
await as("authenticated", GUEST2);
await db.query(`DELETE FROM reviews WHERE id IN ('${id(910)}', '${id(911)}')`);
await sup();
check("guest deletes only the own review, its reports go along", (await count(`reviews WHERE id = '${id(911)}'`)) === 0 && (await count(`reviews WHERE id = '${id(910)}'`)) === 1
  && (await count(`review_reports WHERE review_id = '${id(911)}'`)) === 0);
await db.exec(`INSERT INTO reviews (id, restaurant_id, user_id) VALUES ('${id(930)}', '${R2}', '${GUEST}')`);
for (const reason of Object.keys(REVIEW_REASONS)) check(`reason ${reason} is accepted by the database`, (await err(`UPDATE reviews SET removed_reason = '${reason}' WHERE id = '${id(930)}'`)) === "");
if (!ok) Deno.exit(1);
