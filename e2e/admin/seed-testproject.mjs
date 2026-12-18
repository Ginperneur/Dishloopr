// Fills an ISOLATED Supabase test project with the admin test fixtures (same data as mock-supabase.mjs).
// Never point this at production: it refuses the production project ref.
// Env: TEST_SUPABASE_URL, TEST_SUPABASE_SERVICE_KEY, TEST_ADMIN_PASSWORD.
// Run: node e2e/admin/seed-testproject.mjs [--reset]
import { tables, ADMIN_ID, uid } from './mock-supabase.mjs';

const URL_ = process.env.TEST_SUPABASE_URL;
const KEY = process.env.TEST_SUPABASE_SERVICE_KEY;
const PASSWORD = process.env.TEST_ADMIN_PASSWORD;
if (!URL_ || !KEY || !PASSWORD) throw new Error('TEST_SUPABASE_URL, TEST_SUPABASE_SERVICE_KEY en TEST_ADMIN_PASSWORD zijn nodig');
if (URL_.includes('uktafmxojymsojqewzuy')) throw new Error('Weigering: dit is het productieproject');

const H = { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' };
const api = async (path, init = {}) => {
  const res = await fetch(URL_ + path, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null };
};

// Tables in insert order (parents first). Delete runs in reverse.
const ORDER = ['cities', 'profiles', 'restaurants', 'restaurant_claims', 'claim_requests', 'contact_messages', 'outreach_messages',
  'outreach_replies', 'package_orders', 'newsletter_editions', 'search_logs', 'reviews', 'dishes', 'restaurant_dishes',
  'admin_activity_logs', 'claim_activity_logs', 'scrape_queue', 'owner_pro_subscriptions', 'error_logs'];

export async function columns() {
  const r = await api('/rest/v1/', { headers: { accept: 'application/openapi+json' } });
  const defs = r.body?.definitions ?? {};
  return Object.fromEntries(Object.entries(defs).map(([t, d]) => [t, new Set(Object.keys(d.properties ?? {}))]));
}

const users = [
  { id: ADMIN_ID, email: 'beheer@test.example', name: 'Gin Beheer', password: PASSWORD },
  ...tables.profiles.slice(1).map((p) => ({ id: p.id, email: p.email, name: p.name, password: PASSWORD + '-eigenaar' })),
];

async function ensureUsers() {
  for (const u of users) {
    const r = await api('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ id: u.id, email: u.email, password: u.password, email_confirm: true, user_metadata: { name: u.name, full_name: u.name } }) });
    if (!r.ok && r.status !== 422) throw new Error(`gebruiker ${u.email}: ${r.status} ${JSON.stringify(r.body)}`);
  }
  const role = await api('/rest/v1/user_roles?on_conflict=user_id,role', { method: 'POST', headers: { prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify([{ user_id: ADMIN_ID, role: 'admin' }]) });
  if (!role.ok) throw new Error('adminrol: ' + JSON.stringify(role.body));
}

const clean = (row, cols) => Object.fromEntries(Object.entries(row).filter(([k]) => cols.has(k)));

export async function reset() {
  const cols = await columns();
  for (const t of [...ORDER].reverse()) {
    if (!cols[t] || t === 'profiles' || t === 'cities') continue;
    const ids = (tables[t] ?? []).map((r) => r.id).filter(Boolean);
    // Also remove rows the tests created for the fixture restaurants (claims, logs, orders).
    const byRestaurant = cols[t].has('restaurant_id') ? `?restaurant_id=in.(${tables.restaurants.map((r) => r.id).join(',')})` : null;
    if (byRestaurant) await api(`/rest/v1/${t}${byRestaurant}`, { method: 'DELETE' });
    if (ids.length) await api(`/rest/v1/${t}?id=in.(${ids.join(',')})`, { method: 'DELETE' });
    // search_logs has generated ids: remove only the fixture rows (query 'q'), so parallel proofs keep their own.
    if (t === 'search_logs') await api('/rest/v1/search_logs?query_norm=eq.q', { method: 'DELETE' });
  }
}

export async function seed({ quiet = false } = {}) {
  const cols = await columns();
  await ensureUsers();
  const report = {};
  for (const t of ORDER) {
    if (!cols[t]) { report[t] = 'tabel bestaat niet'; continue; }
    const rows = (tables[t] ?? []).map((r) => clean(r, cols[t]));
    if (!rows.length) { report[t] = 0; continue; }
    // PostgREST bulk inserts need identical keys per batch.
    const groups = Object.values(Object.groupBy(rows, (r) => Object.keys(r).sort().join()));
    const errors = [];
    for (const g of groups) {
      const conflict = 'id' in g[0] ? '?on_conflict=id' : '';
      const r = await api(`/rest/v1/${t}${conflict}`, { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(g) });
      if (!r.ok) errors.push(`FOUT ${r.status}: ${r.body?.message ?? JSON.stringify(r.body)}`);
    }
    report[t] = errors.length ? errors.join('; ') : rows.length;
  }
  if (!quiet) console.table(report);
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--reset')) await reset();
  const rep = await seed();
  if (Object.values(rep).some((v) => typeof v === 'string')) process.exitCode = 1;
}

export { uid };
