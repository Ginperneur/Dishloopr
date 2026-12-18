// Local stand-in for Supabase, for admin tests only. Nothing here reaches a real project:
// the dev server is started with VITE_SUPABASE_URL pointing at this server.
// Run: node e2e/admin/mock-supabase.mjs [port] [pics.json]
// Writes are recorded (GET /__log), can be made to fail once (POST /__fail?table=x) and reset (POST /__reset).
import http from 'node:http';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const MAIN = import.meta.url === pathToFileURL(process.argv[1]).href;
const PORT = Number((MAIN && process.argv[2]) || 54399);
const PICS = MAIN && process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : [];
const BASE = `http://127.0.0.1:${PORT}`;

export const ADMIN_ID = '00000000-0000-4000-8000-000000000001';
export const uid = (kind, n) => `${kind.toString(16).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** n working days before now, at a fixed morning time. */
export function wdAgo(n, hour = 9, min = 12) {
  const d = new Date();
  d.setHours(hour, min, 0, 0);
  while (n > 0) { d.setDate(d.getDate() - 1); if (d.getDay() !== 0 && d.getDay() !== 6) n--; }
  return d.toISOString();
}

const names = ['Osteria Limoen', 'Nori aan de Kade', 'Koffiekompas', 'Bistro Walnoot', 'De Peperlamp', 'Brood & Biet', 'Tafel Zilver', 'Casa Clementine', 'Ramen Kumo', 'Branderij Linde', 'Het Kleine Hof', 'Maan en Munt', 'Dille & Dadel', 'Aan de Vaart', 'Vuur & Vijg', 'Koper en Koriander', 'Zoutviool', 'Miso Merel', 'Bord & Boon', 'De Vrije Keuken', 'Rode Citroen', 'Gouden Prei', 'Lepelbloem', 'Nootmuskaat Noord'];
const cityNames = ['Utrecht', 'Amsterdam', 'Rotterdam', 'Apeldoorn', 'Den Haag', 'Eindhoven'];
const people = ['Mila Vermeer', 'Noah van Laar', 'Sofia Winters', 'David Boswijk', 'June van Dam', 'Mees Willems', 'Fleur Jansen', 'Felix Visser', 'Wout Maas', 'Julia Smit', 'Lou de Wit', 'Ben Roemer'];
const domain = (s) => s.toLowerCase().replace(/[^a-z]/g, '') + '.example';
const mail = (i) => people[i % 12].split(' ')[0].toLowerCase() + '@' + domain(names[i % 24]);

const cities = cityNames.map((name, i) => ({ id: uid(2, i + 1), name, slug: name.toLowerCase().replace(/ /g, '-') }));
const profiles = [
  { id: ADMIN_ID, name: 'Gin Beheer', email: 'beheer@test.example', created_at: wdAgo(40) },
  ...people.map((name, i) => ({ id: uid(3, i + 1), name, email: mail(i), created_at: wdAgo(i + 1) })),
];
const restaurants = Array.from({ length: 144 }, (_, i) => {
  const name = names[i % 24] + (i < 24 ? '' : ' ' + ['', 'Oost', 'Zuid', 'West', 'Noord', 'Centrum'][Math.floor(i / 24)]);
  const city = cities[(i + Math.floor(i / 24)) % 6];
  const claimed = i >= 6 && i % 5 !== 0;
  return {
    id: uid(1, i + 1), name, slug: domain(name).split('.')[0] + '-' + (i + 1),
    address: ['Vijgenhof', 'Lepelstraat', 'Peperplein', 'Koperkade'][i % 4] + ' ' + (12 + i),
    city_id: city.id, cities: { name: city.name },
    images: PICS.length ? [`${BASE}/img/${2 + (i % 7)}.webp`] : [],
    is_active: i % 7 !== 6, is_featured: i % 6 === 1, is_top_listing: i % 7 === 4,
    claimed_by_owner_id: claimed ? uid(3, (i % 12) + 1) : null,
    claim_status: claimed ? 'verified_owner' : 'unclaimed',
    needs_manual_review: i % 7 === 3,
    website_url: i % 4 === 2 || i % 11 === 5 ? null : 'https://' + domain(name),
    website_status: i % 10 === 1 ? 'broken' : 'ok',
    geo_lat: i % 8 !== 3 ? 52.09 : null, geo_lng: i % 8 !== 3 ? 5.12 : null,
    reservation_url: i % 3 !== 2 ? 'https://reserveren.example/' + (i + 1) : null,
    zenchef_id: null, instagram_url: null, tiktok_url: null,
    rating: Number((4.9 - (i % 10) / 10).toFixed(1)), review_count: 8 + i,
    owner_tier: i % 6 === 3 && i >= 6 ? 'pro' : 'basic', owner_pro_override: false,
    cuisines: i % 9 === 4 ? [] : [['Italiaans', 'Japans', 'Koffiebar', 'Frans', 'Mediterraan', 'Lunch', 'Bistro'][i % 7]],
    ambience_tags: ['Gezellig'], opening_hours: { di: '12:00-22:00' },
    created_at: wdAgo(i), updated_at: wdAgo(i),
  };
});
const R = (i) => restaurants[i];
const rEmbed = (i) => ({ id: R(i).id, name: R(i).name, images: R(i).images, claim_status: R(i).claim_status, cities: R(i).cities, slug: R(i).slug, website_url: R(i).website_url });

export const tables = {
  cities, profiles, restaurants,
  restaurant_claims: [
    { id: uid(4, 1), user_id: uid(3, 1), restaurant_id: R(0).id, status: 'pending', verification_method: 'manual_proof', created_at: wdAgo(3, 8, 12),
      verification_proof: { full_name: 'Mila Vermeer', job_title: 'Eigenaar', phone: '0612345678', files: ['claims/1/kvk-uittreksel.pdf'],
        ai_screening: { verdict: 'review', doc_type: 'kvk_extract', confidence: 0.92, checks: { name: true, postal_code: true, house_number: true, claimant_listed: true }, kvk_number: '12345678' } } },
    { id: uid(4, 2), user_id: uid(3, 3), restaurant_id: R(2).id, status: 'phone_verified', verification_method: 'manual_proof', created_at: wdAgo(1, 8, 14), verification_proof: null },
    { id: uid(4, 3), user_id: uid(3, 5), restaurant_id: R(4).id, status: 'pending', verification_method: 'manual_proof', created_at: wdAgo(1, 9, 16),
      verification_proof: { full_name: 'June van Dam', job_title: 'Eigenaar', phone: '0687654321', files: ['claims/3/kvk.pdf'], ai_screening: { checks: { name: true, postal_code: true, house_number: false, claimant_listed: true } } } },
    { id: uid(4, 4), user_id: uid(3, 6), restaurant_id: R(5).id, status: 'email_verified', verification_method: 'domain_email', created_at: wdAgo(0, 8, 17), verification_proof: null },
  ].map((c) => ({ ...c, restaurant: rEmbed(restaurants.findIndex((r) => r.id === c.restaurant_id)) })),
  claim_requests: [
    { id: uid(5, 1), user_id: uid(3, 2), restaurant_id: R(1).id, status: 'pending', created_at: wdAgo(2, 9, 13) },
    { id: uid(5, 2), user_id: uid(3, 4), restaurant_id: R(3).id, status: 'pending', created_at: wdAgo(2, 8, 15) },
  ].map((c) => ({ ...c, restaurant: rEmbed(restaurants.findIndex((r) => r.id === c.restaurant_id)), restaurants: { name: rEmbed(restaurants.findIndex((r) => r.id === c.restaurant_id)).name } })),
  contact_messages: [
    { id: uid(6, 1), subject: 'Reserveringslink al aangepast', message: 'De link op onze pagina werkt inmiddels weer. Jullie kunnen mijn eerdere melding sluiten. Bedankt!', name: people[6], email: mail(6), created_at: wdAgo(2), status: 'nieuw', admin_notes: null, category: 'gegevens' },
    { id: uid(6, 2), subject: 'Openingstijden op zondag', message: 'Waar kan ik onze afwijkende openingstijden voor zondag invoeren?', name: people[7], email: mail(7), created_at: wdAgo(1), status: 'nieuw', admin_notes: null, category: 'vraag' },
    { id: uid(6, 3), subject: 'Onze pagina claimen', message: 'Ik krijg de bevestiging niet binnen. Kunnen jullie even meekijken?', name: people[8], email: mail(8), created_at: wdAgo(0), status: 'nieuw', admin_notes: null, category: 'probleem' },
  ],
  outreach_messages: [
    { id: uid(7, 1), restaurant_id: R(0).id, subject: 'Claim je restaurantpagina', status: 'sent', to_email: mail(0), sent_at: wdAgo(2), created_at: wdAgo(2), segment: 'zichtbaar', wave: 1, restaurants: { name: R(0).name } },
    { id: uid(7, 2), restaurant_id: R(0).id, subject: 'Hoe reserveren je gasten?', status: 'sent', to_email: mail(0), sent_at: wdAgo(7), created_at: wdAgo(7), segment: 'zichtbaar', wave: 2, restaurants: { name: R(0).name } },
  ],
  outreach_replies: [
    { id: uid(8, 1), restaurant_id: R(0).id, subject: 'Re: Claim je restaurantpagina', from_email: mail(0), from_name: people[0], received_at: wdAgo(1), status: 'te_beoordelen', body_text: 'Bedankt voor de uitnodiging. Ik heb het uittreksel toegevoegd.', categorie: 'vraag', attachments: [], restaurants: { name: R(0).name } },
    { id: uid(8, 2), restaurant_id: R(1).id, subject: 'Re: Openingstijden tijdens de feestdagen', from_email: mail(1), from_name: people[1], received_at: wdAgo(0), status: 'te_beoordelen', body_text: 'De tijden voor de feestdagen kloppen nu op onze pagina.', categorie: 'bedankt', attachments: [], restaurants: { name: R(1).name } },
  ],
  package_orders: [
    { id: uid(9, 1), restaurant_id: R(1).id, package: 'founding_partner', plan: 'year', page_slug: 'ramen-utrecht', status: 'active', fulfillment_status: 'n_a', amount_cents: 5900, created_at: wdAgo(1), restaurants: { name: R(1).name, images: R(1).images, cities: R(1).cities } },
    { id: uid(9, 2), restaurant_id: R(6).id, package: 'menu_service', plan: 'once', status: 'active', fulfillment_status: 'todo', amount_cents: 7900, created_at: wdAgo(3), restaurants: { name: R(6).name, images: R(6).images, cities: R(6).cities } },
    { id: uid(9, 3), restaurant_id: R(12).id, package: 'menu_service', plan: 'once', status: 'active', fulfillment_status: 'todo', amount_cents: 7900, created_at: wdAgo(2), restaurants: { name: R(12).name, images: R(12).images, cities: R(12).cities } },
  ],
  newsletter_editions: [{ id: uid(17, 1), title: 'Nieuwsbrief december', sent_at: wdAgo(4), recipient_count: 150, status: 'sent', created_at: wdAgo(5) }],
  search_logs: Array.from({ length: 99 }, (_, i) => ({ query: 'q', query_norm: 'q', results_count: 3, created_at: new Date(Date.now() - (i % 7) * 86_400_000 - 3_600_000).toISOString() })),
  reviews: [0, 1, 2, 3].map((i) => ({ id: uid(10, i + 1), restaurant_id: R(i + 6).id, user_id: uid(3, i + 1), rating: 5 - (i % 2), title: 'Fijne lunch', body: 'Snelle bediening en een heerlijke lunch.', status: 'pending', created_at: wdAgo(i), restaurants: { name: R(i + 6).name } })),
  dishes: ['Pappardelle al limone', 'Miso ramen', 'Flat white', 'Uiensoep', 'Geroosterde aubergine', 'Broodje geitenkaas'].map((name, i) => ({ id: uid(12, i + 1), name, slug: name.toLowerCase().replace(/ /g, '-') })),
  restaurant_dishes: [0, 1, 2, 3, 4, 5].map((i) => ({ id: uid(11, i + 1), restaurant_id: R(0).id, dish_id: uid(12, i + 1), price: 6.5 + i * 2, is_signature: i === 0, status: 'approved', sort_order: i, created_at: wdAgo(5), dishes: { name: ['Pappardelle al limone', 'Miso ramen', 'Flat white', 'Uiensoep', 'Geroosterde aubergine', 'Broodje geitenkaas'][i] } })),
  admin_activity_logs: [{ id: uid(13, 1), user_id: ADMIN_ID, action_type: 'Gegevens gecontroleerd', entity_type: 'restaurant', entity_id: R(0).id, details: {}, created_at: wdAgo(1) }],
  claim_activity_logs: [],
  scrape_queue: [['done', 1], ['failed', 1], ['queued', 0]].map(([status, d], i) => ({ id: uid(14, i + 1), restaurant_id: R(i).id, restaurant_name: R(i).name, website_url: 'https://' + domain(R(i).name), status, created_at: wdAgo(d) })),
  owner_pro_subscriptions: [{ id: uid(15, 1), user_id: uid(3, 4), status: 'active' }],
  error_logs: [{ id: uid(16, 1), created_at: wdAgo(0), message: 'Menu laden mislukt' }],
};

const initial = JSON.stringify(tables);
const count = (t, f) => (tables[t] ?? []).filter(f).length;
const oldest = (t, f, col = 'created_at') => (tables[t] ?? []).filter(f).map((r) => r[col]).sort()[0] ?? null;
const stat = (n, o) => ({ count: n, oldest: o });
function snapshot() {
  const open = (c) => ['pending', 'email_verified', 'phone_verified'].includes(c.status);
  return {
    claimsNew: stat(count('restaurant_claims', open), oldest('restaurant_claims', open)),
    claimsLegacy: stat(count('claim_requests', (c) => c.status === 'pending'), oldest('claim_requests', (c) => c.status === 'pending')),
    dishes: stat(126, wdAgo(20)), reviews: stat(count('reviews', (r) => r.status === 'pending'), oldest('reviews', (r) => r.status === 'pending')),
    support: stat(2, wdAgo(1)), contact: stat(count('contact_messages', (r) => r.status === 'nieuw'), oldest('contact_messages', (r) => r.status === 'nieuw')),
    edits: stat(1, wdAgo(1)), tagRequests: stat(2, wdAgo(1)), eventReleases: stat(1, wdAgo(0)), optouts: stat(0, null),
    suggestions: stat(1, wdAgo(2)), discovery: stat(72, wdAgo(30)), manualReview: stat(count('restaurants', (r) => r.needs_manual_review), null),
    outreachReplies: stat(count('outreach_replies', (r) => r.status === 'te_beoordelen'), oldest('outreach_replies', (r) => r.status === 'te_beoordelen', 'received_at')),
    menuService: stat(count('package_orders', (r) => r.package === 'menu_service' && r.fulfillment_status === 'todo'), oldest('package_orders', (r) => r.package === 'menu_service' && r.fulfillment_status === 'todo')),
  };
}

const rpcs = {
  has_role: () => admin,
  admin_queue_snapshot: snapshot,
  admin_hidden_for_menu_count: () => 3,
  public_launch_date: () => '2026-12-01',
  search_log_report: () => [['ramen', 31, 0], ['pizza', 27, 2], ['pho', 19, 4], ['tiramisu', 12, 0], ['bibimbap', 7, 3], ['khao soi', 3, 3]]
    .map(([zoekterm, zoekopdrachten, zonder_resultaat]) => ({ zoekterm, zoekopdrachten, zonder_resultaat, klikken: 0, sessies: 1, gem_resultaten: 4, steden: 'Utrecht', laatst: wdAgo(0) })),
  owner_daily_metrics: () => {
    const out = [];
    for (let i = 0; i < 30; i++) {
      const dag = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      out.push({ dag, metric: 'bekeken', n: 17 + ((i * 7) % 12) });
      if (i < 4) ['website', 'telefoon', 'reserveren', 'route'].forEach((metric, j) => out.push({ dag, metric, n: [4, 2, 3, 2][j] }));
    }
    return out;
  },
};

const log = [];
const failNext = new Set();
const failAlways = new Set();
let admin = true;
let delay = 0;

/** The subset of PostgREST filters the admin uses. Unknown columns or operators do not filter. */
function filterRows(rows, params) {
  let out = rows;
  for (const [col, raw] of params) {
    if (['select', 'order', 'limit', 'offset', 'or', 'on_conflict', 'columns'].includes(col)) continue;
    const not = raw.startsWith('not.');
    const v = not ? raw.slice(4) : raw;
    const [op, ...rest] = v.split('.');
    const val = rest.join('.');
    const test = (r) => {
      if (!(col in r)) return true;
      const x = r[col];
      if (op === 'eq') return String(x) === val;
      if (op === 'neq') return String(x) !== val;
      if (op === 'is') return val === 'null' ? x == null : String(x) === val;
      if (op === 'in') return val.replace(/^\(|\)$/g, '').split(',').map((s) => s.replace(/"/g, '')).includes(String(x));
      if (op === 'gte') return String(x) >= val;
      if (op === 'lte') return String(x) <= val;
      return true;
    };
    out = out.filter((r) => (not ? !test(r) : test(r)));
  }
  const or = params.get('or');
  if (or) {
    const parts = or.replace(/^\(|\)$/g, '').split(',');
    const ilike = parts.filter((p) => p.includes('.ilike.'));
    if (ilike.length) {
      const term = ilike[0].split('.ilike.')[1].replace(/%/g, '').toLowerCase();
      out = out.filter((r) => ilike.some((p) => String(r[p.split('.')[0]] ?? '').toLowerCase().includes(term)));
    } else if (parts.every((p) => /\.(is\.null|eq\.\{\})$/.test(p))) {
      out = out.filter((r) => parts.some((p) => { const c = p.split('.')[0]; return r[c] == null || (Array.isArray(r[c]) && !r[c].length); }));
    }
  }
  const order = params.get('order');
  if (order) {
    const [c, dir] = order.split(',')[0].split('.');
    out = [...out].sort((a, b) => String(a[c] ?? '').localeCompare(String(b[c] ?? '')) * (dir === 'desc' ? -1 : 1));
  }
  return out;
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', ...headers });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' });
    return res.end();
  }
  const url = new URL(req.url, BASE);
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const body = raw ? (() => { try { return JSON.parse(raw); } catch { return raw; } })() : undefined;
  const p = url.pathname;

  if (p === '/__log') return send(res, 200, log);
  if (p === '/__reset') { log.length = 0; failNext.clear(); failAlways.clear(); admin = true; delay = 0; Object.assign(tables, JSON.parse(initial)); return send(res, 200, { ok: true }); }
  if (p === '/__role') { admin = url.searchParams.get('admin') === '1'; return send(res, 200, { ok: true }); }
  if (p === '/__many') {
    // A long queue: copies of the first row with fresh ids and spread dates.
    const t = url.searchParams.get('table'), n = Number(url.searchParams.get('n') || 80), base = tables[t][0];
    for (let i = 0; i < n; i++) tables[t].push({ ...base, id: uid(99, i + 1), created_at: wdAgo(i % 9, 8 + (i % 9), i % 60) });
    return send(res, 200, { ok: true });
  }
  if (p === '/__delay') { delay = Number(url.searchParams.get('ms') || 0); return send(res, 200, { ok: true }); }
  if (p === '/__fail') { (url.searchParams.get('always') ? failAlways : failNext).add(url.searchParams.get('table')); return send(res, 200, { ok: true }); }
  if (delay && (p.startsWith('/rest/') || p.startsWith('/functions/')) && !p.endsWith('/rpc/has_role')) await new Promise((r) => setTimeout(r, delay));
  if (p.startsWith('/img/')) {
    const n = Number(p.match(/\d+/)?.[0]);
    const data = PICS[n];
    if (!data) return send(res, 404, {});
    res.writeHead(200, { 'content-type': 'image/webp', 'access-control-allow-origin': '*', 'cache-control': 'max-age=3600' });
    return res.end(Buffer.from(data.split(',')[1], 'base64'));
  }
  if (p === '/auth/v1/user') return send(res, 200, { id: ADMIN_ID, aud: 'authenticated', role: 'authenticated', email: 'beheer@test.example', app_metadata: {}, user_metadata: {} });
  if (p.startsWith('/auth/v1/')) return send(res, 200, {});
  if (p.startsWith('/functions/v1/')) {
    const name = p.split('/')[3];
    log.push({ method: req.method, kind: 'function', name, body });
    if (failNext.delete(name)) return send(res, 500, { error: 'Testfout van de mockserver' });
    return send(res, 200, { ok: true });
  }
  if (p.startsWith('/storage/v1/object/')) {
    res.writeHead(200, { 'content-type': 'application/pdf', 'access-control-allow-origin': '*' });
    return res.end('%PDF-1.4\n% testbestand\n');
  }
  const rpc = p.match(/^\/rest\/v1\/rpc\/(\w+)/);
  if (rpc) {
    const fn = rpc[1];
    if (!['has_role', 'admin_queue_snapshot', 'admin_hidden_for_menu_count', 'public_launch_date', 'owner_daily_metrics', 'search_log_report'].includes(fn)) log.push({ method: 'POST', kind: 'rpc', name: fn, body });
    if (failNext.delete(fn) || failAlways.has(fn)) return send(res, 400, { message: 'Testfout van de mockserver', code: 'P0001' });
    if (fn === 'admin_set_restaurants_hidden' && body) {
      for (const r of tables.restaurants) if (body.p_ids.includes(r.id)) r.is_active = !body.p_hidden;
      return send(res, 200, null);
    }
    return send(res, 200, rpcs[fn] ? rpcs[fn](body) : null);
  }
  const rest = p.match(/^\/rest\/v1\/(\w+)/);
  if (!rest) return send(res, 404, { message: 'not found' });
  const table = rest[1];
  const rows = tables[table] ?? [];

  if ((req.method === 'GET' || req.method === 'HEAD') && failAlways.has(table)) return send(res, 400, { message: 'Testfout van de mockserver', code: 'P0001' });
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (table === 'restaurants' && /^eq\.(?![0-9a-f-]{36}$)/.test(url.searchParams.get('id') ?? 'x')) {
      return send(res, 400, { code: '22P02', message: 'invalid input syntax for type uuid' });
    }
    const all = filterRows(rows, url.searchParams);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : all.length;
    const slice = all.slice(offset, offset + limit);
    const headers = { 'content-range': `${slice.length ? offset : '*'}-${offset + slice.length - 1}/${all.length}` };
    if ((req.headers.accept ?? '').includes('vnd.pgrst.object')) {
      if (!slice.length) return send(res, 406, { code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows' });
      return send(res, 200, slice[0], headers);
    }
    return req.method === 'HEAD' ? send(res, 200, undefined, headers) : send(res, 200, slice, headers);
  }
  // Writes: recorded, applied to the fixtures, or failed once on request.
  log.push({ method: req.method, kind: 'table', name: table, query: url.search, body });
  if (failNext.delete(table)) return send(res, 400, { message: 'Testfout van de mockserver', code: '23514' });
  if (req.method === 'PATCH') {
    for (const r of filterRows(rows, url.searchParams)) Object.assign(r, body);
  }
  if (req.method === 'DELETE') {
    const gone = new Set(filterRows(rows, url.searchParams));
    if (tables[table]) tables[table] = rows.filter((r) => !gone.has(r));
  }
  if (req.method === 'POST' && tables[table] && body) tables[table].push(...(Array.isArray(body) ? body : [body]));
  return send(res, req.method === 'POST' ? 201 : 200, []);
});

// Only listen when run directly; seed-testproject.mjs imports the fixtures.
if (MAIN) server.listen(PORT, '127.0.0.1', () => console.log('mock supabase on ' + BASE));
