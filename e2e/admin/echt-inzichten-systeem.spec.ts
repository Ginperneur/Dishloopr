// Proofs for Inzichten, Catalogus and Systeem against the isolated test project (group D).
// The admin acts in the UI; the database (real RLS, triggers, database and edge functions) is checked afterwards.
// Runs in parallel with other groups: only own rows (uid kinds 0x70 to 0x7f, names starting with "D-"),
// own test accounts on @test.example (created and removed through the auth admin API), never refill().
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { test, expect, type Browser, type Locator, type Page } from '@playwright/test';
import { db, count, arrange } from './echt';
import { ADMIN_ID, uid } from './mock-supabase.mjs';

const URL_ = process.env.TEST_SUPABASE_URL!;
const KEY = process.env.TEST_SUPABASE_SERVICE_KEY!;
const ANON = process.env.TEST_SUPABASE_ANON_KEY!;
const PORT = process.env.ECHT_PORT ?? '8087';
if (!URL_ || URL_.includes('uktafmxojymsojqewzuy')) throw new Error('Weigering: productie');
const REF = new URL(URL_).hostname.split('.')[0];
const SH = { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' };

const K = { city: 0x70, rest: 0x71, dish: 0x72, link: 0x73, claim: 0x74, legacy: 0x75, setting: 0x76, log: 0x77, err: 0x78, visit: 0x79, page: 0x7a, review: 0x7b, rate: 0x7c, user: 0x7d };
const ids = (kind: number, n: number) => Array.from({ length: n }, (_, i) => uid(kind, i + 1));
const ago = (days: number, extraMs = 0) => new Date(Date.now() - days * 86_400_000 - extraMs).toISOString();
const num = async (l: Locator) => Number((await l.innerText()).replace(/[^\d-]/g, ''));

/* ------------------------------------------------------------- testgegevens */

const C = {
  a: { id: uid(K.city, 1), name: 'D-Teststad Aa', slug: 'd-teststad-aa', province: null as string | null },
  b: { id: uid(K.city, 2), name: 'D-Teststad Bb', slug: 'd-teststad-bb', province: null },
  dek: { id: uid(K.city, 3), name: 'D-Dekkingstad', slug: 'd-dekkingstad', province: null },
  regio: { id: uid(K.city, 4), name: 'D-Regiostad', slug: 'd-regiostad', province: 'D-Provincie' },
  exp: { id: uid(K.city, 5), name: 'D-Exportstad ’s-Hertogenbosch Ëijsden', slug: 'd-exportstad', province: null },
};

const USERS = [
  { n: 1, name: 'D-Gebruiker Zoekproef', email: 'd-zoekproef@test.example' },
  { n: 2, name: 'D-Eigenaar Verloop', email: 'd-eigenaar@test.example' },
  { n: 3, name: 'D-Rolproef', email: 'd-rolproef@test.example' },
  { n: 4, name: 'D-Actieve Recensent', email: 'd-actief@test.example' },
  { n: 5, name: 'D-Stille Recensent', email: 'd-stil@test.example' },
  { n: 6, name: 'D-Nieuwe Gebruiker', email: 'd-nieuw@test.example' },
].map((u) => ({ ...u, id: uid(K.user, u.n), password: randomUUID() + 'Aa1!' }));
const U = (n: number) => USERS[n - 1];

const OWNER = uid(K.user, 2);
type RestRow = { id: string; name: string; city: string; active?: boolean; geo?: boolean; owner?: string | null; updated?: string };
const REST: RestRow[] = [
  { id: uid(K.rest, 1), name: 'D-Dekking Een', city: C.dek.id, geo: true, owner: OWNER },
  { id: uid(K.rest, 2), name: 'D-Dekking Twee', city: C.dek.id, geo: true, owner: OWNER },
  { id: uid(K.rest, 3), name: 'D-Dekking Drie', city: C.dek.id, geo: true },
  { id: uid(K.rest, 4), name: 'D-Dekking Vier', city: C.dek.id, active: false },
  { id: uid(K.rest, 5), name: 'D-Ketenbistro', city: C.a.id },
  { id: uid(K.rest, 6), name: 'D-Ketenbistro', city: C.b.id },
  { id: uid(K.rest, 7), name: 'D-Verloop 29', city: C.a.id, owner: OWNER, updated: ago(29) },
  { id: uid(K.rest, 8), name: 'D-Verloop 30', city: C.a.id, owner: OWNER, updated: ago(30, 3_600_000) },
  { id: uid(K.rest, 9), name: 'D-Verloop 90', city: C.a.id, owner: OWNER, updated: ago(90, 3_600_000) },
  { id: uid(K.rest, 10), name: 'D-Claimbistro Een', city: C.a.id },
  { id: uid(K.rest, 11), name: 'D-Claimbistro Twee', city: C.a.id },
  { id: uid(K.rest, 12), name: 'D-Claimbistro Drie', city: C.a.id },
  { id: uid(K.rest, 13), name: 'D-Logboekbistro', city: C.a.id },
  { id: uid(K.rest, 14), name: 'D-Stillebistro', city: C.a.id },
  { id: uid(K.rest, 15), name: 'D-Testbezoekbistro', city: C.a.id },
  { id: uid(K.rest, 16), name: 'D-Keukenbistro', city: C.a.id },
  { id: uid(K.rest, 17), name: 'D-Gerechtbistro Een', city: C.a.id },
  { id: uid(K.rest, 18), name: 'D-Gerechtbistro Twee', city: C.b.id },
];
const R = (n: number) => REST[n - 1].id;

const DISH = {
  bami: { id: uid(K.dish, 1), name: 'D-testgerecht bami', slug: 'd-testgerecht-bami', cuisine_tags: ['indonesisch'], synonyms: ['d-bami'] },
  sate: { id: uid(K.dish, 2), name: 'D-testgerecht saté', slug: 'd-testgerecht-sate', cuisine_tags: [], synonyms: ['d-sate'] },
  k1: { id: uid(K.dish, 3), name: 'D-keukengerecht een', slug: 'd-keukengerecht-een', cuisine_tags: [], synonyms: ['d-een'] },
  k2: { id: uid(K.dish, 4), name: 'D-keukengerecht twee', slug: 'd-keukengerecht-twee', cuisine_tags: [], synonyms: ['d-twee'] },
  k3: { id: uid(K.dish, 5), name: 'D-keukengerecht drie', slug: 'd-keukengerecht-drie', cuisine_tags: [], synonyms: ['d-drie'] },
};
const CUISINE_PAGE = 'd-keuken-d-teststad-aa';

/* ------------------------------------------------------------------ helpers */

/** Remove this group's rows (service role, cleanup only). */
async function wipe(table: string, filter: string) {
  const res = await fetch(`${URL_}/rest/v1/${table}?${filter}`, { method: 'DELETE', headers: SH });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
}

async function createUser(u: (typeof USERS)[number]) {
  const res = await fetch(`${URL_}/auth/v1/admin/users`, {
    method: 'POST', headers: SH,
    body: JSON.stringify({ id: u.id, email: u.email, password: u.password, email_confirm: true, user_metadata: { name: u.name, full_name: u.name } }),
  });
  if (!res.ok) throw new Error(`gebruiker ${u.email}: ${res.status} ${await res.text()}`);
}
async function deleteUser(id: string) {
  const res = await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: SH });
  if (!res.ok && res.status !== 404) throw new Error(`gebruiker ${id}: ${res.status} ${await res.text()}`);
}

type Session = { access_token: string; user: { id: string } };
/** Sign a test account in through the auth API (password generated in code, never typed in a form). */
async function signIn(u: (typeof USERS)[number]): Promise<Session> {
  const res = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify({ email: u.email, password: u.password }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error('inloggen ' + u.email + ': ' + JSON.stringify(body));
  return body;
}
/** A request with a test account's token: real RLS for that account. */
function asUser(s: Session, path: string, init: RequestInit = {}) {
  return fetch(`${URL_}${path}`, { ...init, headers: { apikey: ANON, authorization: `Bearer ${s.access_token}`, 'content-type': 'application/json', ...(init.headers ?? {}) } });
}
/** What a visitor without an account gets from a database function. */
async function visitorRpc<T>(fn: string, args: object): Promise<T> {
  const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: ANON, authorization: `Bearer ${ANON}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  if (!res.ok) throw new Error(`${fn}: ${res.status} ${await res.text()}`);
  return res.json();
}
/** Cmd+K (Ctrl+K elsewhere): the shell's shortcut for the admin search. */
async function openSearch(page: Page) {
  const box = page.getByPlaceholder('Zoek restaurant, gebruiker of pagina…');
  await page.locator('main').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Meta+k');
  await expect(box).toBeVisible();
  return box;
}
/** A browser signed in as a test account. */
async function userPage(browser: Browser, s: Session): Promise<Page> {
  const origin = `http://localhost:${PORT}`;
  const ctx = await browser.newContext({
    baseURL: origin, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: `sb-${REF}-auth-token`, value: JSON.stringify(s) },
      { name: 'dl_cookie_consent_v1', value: 'necessary' },
      { name: 'dl_cookie_consent_v1_date', value: new Date().toISOString() },
      { name: `onboarding-shown-${s.user.id}`, value: 'true' },
    ] }] },
  });
  return ctx.newPage();
}

const killSwitchKeys = 'key=in.(rate_limiting_enabled,ai_features_enabled)';
let killSwitchBackup: { key: string; value: string }[] | null = null;
async function restoreKillSwitches() {
  if (!killSwitchBackup) return;
  await wipe('app_settings', killSwitchKeys);
  if (killSwitchBackup.length) await arrange('app_settings', killSwitchBackup);
  killSwitchBackup = null;
}

async function cleanup() {
  const rest = REST.map((r) => r.id).join(',');
  const users = USERS.map((u) => u.id).join(',');
  const mine = [...REST.map((r) => r.id), ...ids(K.dish, 5), ...ids(K.city, 5), ...USERS.map((u) => u.id), uid(K.setting, 1)].join(',');
  await restoreKillSwitches();
  await wipe('restaurant_dishes', `restaurant_id=in.(${rest})`);
  await wipe('restaurant_dishes', `dish_id=in.(${ids(K.dish, 5).join(',')})`);
  await wipe('cuisine_dishes', 'cuisine=like.D-*');
  await wipe('seo_landing_pages', `id=in.(${ids(K.page, 2).join(',')})`);
  await wipe('test_visit_requests', `restaurant_id=in.(${rest})`);
  await wipe('reviews', `user_id=in.(${users})`);
  await wipe('restaurant_claims', `restaurant_id=in.(${rest})`);
  await wipe('claim_requests', `restaurant_id=in.(${rest})`);
  await wipe('search_logs', 'query_norm=like.d-test*');
  await wipe('admin_activity_logs', `or=(id.in.(${ids(K.log, 3).join(',')}),entity_id.in.(${mine}),entity_name.like.D-*,entity_name.like.d_*)`);
  await wipe('error_logs', `id=in.(${ids(K.err, 3).join(',')})`);
  await wipe('error_logs', 'message=like.D-echtfout*');
  await wipe('rate_limit_log', 'function_name=like.d-test*');
  await wipe('app_settings', `id=in.(${uid(K.setting, 1)})`);
  await wipe('restaurants', `id=in.(${rest})`);
  await wipe('dishes', `id=in.(${ids(K.dish, 5).join(',')})`);
  await wipe('cities', `id=in.(${ids(K.city, 5).join(',')})`);
  await wipe('user_roles', `user_id=in.(${users})`);
  for (const u of USERS) await deleteUser(u.id);
}

test.beforeAll(async () => {
  test.setTimeout(120_000);
  await cleanup();
  for (const u of USERS) await createUser(u);
  // Profile dates for Gebruikersgedrag: signed up long ago (actief, stil) and recently (nieuw).
  await arrange('profiles', { created_at: ago(120) }, 'PATCH', `id=eq.${U(4).id}`);
  await arrange('profiles', { created_at: ago(200) }, 'PATCH', `id=eq.${U(5).id}`);
  await arrange('profiles', { created_at: ago(5) }, 'PATCH', `id=eq.${U(6).id}`);

  await arrange('cities', Object.values(C).map((c) => ({ ...c, country_code: 'NL', is_active: true })));
  await arrange('restaurants', REST.map((r, i) => ({
    id: r.id, name: r.name, slug: `d-proef-${i + 1}`, city_id: r.city, address: `D-straat ${i + 1}, D-stad`,
    is_active: r.active ?? true, geo_lat: r.geo ? 52.09 : null, geo_lng: r.geo ? 5.12 : null,
    claimed_by_owner_id: r.owner ?? null, claim_status: r.owner ? 'verified_owner' : 'unclaimed', updated_at: r.updated ?? new Date().toISOString(),
  })));
  await arrange('dishes', Object.values(DISH).map((d) => ({ ...d, is_active: true })));
  await arrange('restaurant_dishes', [
    { id: uid(K.link, 1), restaurant_id: R(17), dish_id: DISH.bami.id, status: 'approved_by_admin', source: 'admin' },
    { id: uid(K.link, 2), restaurant_id: R(18), dish_id: DISH.bami.id, status: 'approved_by_admin', source: 'admin' },
    { id: uid(K.link, 3), restaurant_id: R(16), dish_id: DISH.k1.id, status: 'verified_by_owner', source: 'admin' },
    { id: uid(K.link, 4), restaurant_id: R(16), dish_id: DISH.k2.id, status: 'verified_by_owner', source: 'admin' },
    { id: uid(K.link, 5), restaurant_id: R(16), dish_id: DISH.k3.id, status: 'verified_by_owner', source: 'admin' },
  ]);
  await arrange('cuisine_dishes', [
    { cuisine: 'D-Keuken', dish_slug: DISH.k1.slug },
    { cuisine: 'D-Keuken', dish_slug: DISH.k2.slug },
    { cuisine: 'D-Indisch', dish_slug: DISH.bami.slug },
  ]);
  // Search log: three searches in the last 7 days (two without results, one click), one 10 days ago.
  const log = (created_at: string, results_count: number, session_id: string, click = false) => ({
    query: 'D-testgerecht', query_norm: 'd-testgerecht', city: C.a.name, results_count, session_id,
    clicked_restaurant_id: click ? R(3) : null, clicked_at: click ? created_at : null, created_at,
  });
  await arrange('search_logs', [log(ago(0.5), 4, 'd-sessie-1', true), log(ago(2), 0, 'd-sessie-1'), log(ago(3), 0, 'd-sessie-2'), log(ago(10), 0, 'd-sessie-3')]);
  // Claims in both sources: a new pending and a verified claim, and a legacy approved request.
  await arrange('restaurant_claims', [
    { id: uid(K.claim, 1), restaurant_id: R(10), user_id: OWNER, status: 'pending', created_at: ago(2) },
    { id: uid(K.claim, 2), restaurant_id: R(11), user_id: OWNER, status: 'verified', created_at: ago(3) },
  ]);
  await arrange('claim_requests', [{ id: uid(K.legacy, 1), restaurant_id: R(12), user_id: OWNER, status: 'approved', created_at: ago(1) }]);
  await arrange('reviews', [
    { id: uid(K.review, 1), restaurant_id: R(3), user_id: U(4).id, rating: 4, title: 'D-review recent', status: 'published', created_at: ago(10) },
    { id: uid(K.review, 2), restaurant_id: R(3), user_id: U(5).id, rating: 3, title: 'D-review oud', status: 'published', created_at: ago(100) },
  ]);
});

test.afterAll(async () => {
  test.setTimeout(120_000);
  await cleanup();
});

/* ---------------------------------------------------------------- Inzichten */

test.describe('Inzichten (echte database)', () => {
  test('zoeklogboek telt zoekopdrachten, sessies, nulresultaten en klikken per periode', async ({ page }) => {
    expect(await count('search_logs', 'query_norm=eq.d-testgerecht')).toBe(4);
    await page.goto('/admin/inzichten/zoekopdrachten');
    const report = page.locator('table', { has: page.getByRole('columnheader', { name: 'Sessies' }) });
    const cells = report.locator('tr', { hasText: 'd-testgerecht' }).locator('td');
    // Zoekterm, Zoekopdrachten, Sessies, Zonder resultaat, Gem. resultaten, Klikken, Steden (7 dagen, de standaard).
    await expect(cells).toHaveText(['d-testgerecht', '3', '2', '2', '1.3', '1', C.a.name, /\d/]);
    await page.getByRole('button', { name: '30 dagen' }).click();
    await expect(cells).toHaveText(['d-testgerecht', '4', '3', '3', '1', '1', C.a.name, /\d/]);
    await page.getByRole('button', { name: '1 dag', exact: true }).click();
    await expect(cells).toHaveText(['d-testgerecht', '1', '1', '0', '4', '1', C.a.name, /\d/]);
    await page.getByRole('button', { name: '7 dagen' }).click();
    await page.getByLabel('Alleen zonder resultaat').click();
    await expect(cells.nth(3)).toHaveText('2');
  });

  test('populair en zonder resultaat tellen dezelfde periode als het zoeklogboek', async ({ page }) => {
    await page.goto('/admin/inzichten/zoekopdrachten');
    const report = page.locator('table', { has: page.getByRole('columnheader', { name: 'Sessies' }) });
    await expect(report.locator('tr', { hasText: 'd-testgerecht' }).locator('td').nth(1)).toHaveText('3');
    const popular = page.locator('table', { has: page.getByRole('columnheader', { name: '#' }) }).locator('tr', { hasText: 'd-testgerecht' });
    const pop = await num(popular.locator('td').last());
    await page.getByRole('tab', { name: /Geen resultaten/ }).click();
    const zero = await num(page.locator('table', { has: page.getByRole('columnheader', { name: 'Pogingen' }) }).locator('tr', { hasText: 'd-testgerecht' }).locator('td').last());
    console.log(`zoekopdrachten d-testgerecht: logboek 7 dagen 3 (2 zonder resultaat), Populair ${pop}, Geen resultaten ${zero}`);
    expect.soft(pop, 'Populair: zelfde periode als het logboek (7 dagen)').toBe(3);
    expect.soft(zero, 'Geen resultaten: pogingen zonder resultaat in dezelfde periode').toBe(2);
  });

  test('claimverloop telt beide claimbronnen zonder dubbeltelling', async ({ page }) => {
    expect(await count('restaurant_claims', `restaurant_id=in.(${R(10)},${R(11)})`)).toBe(2);
    expect(await count('claim_requests', `restaurant_id=eq.${R(12)}`)).toBe(1);
    const counts = async (since: string) => {
      const [n, nOk, o, oOk] = await Promise.all([
        count('restaurant_claims', `created_at=gte.${since}`), count('restaurant_claims', `created_at=gte.${since}&status=in.(approved,verified)`),
        count('claim_requests', `created_at=gte.${since}`), count('claim_requests', `created_at=gte.${since}&status=in.(approved,verified)`),
      ]);
      return { n, nOk, o, oOk };
    };

    // Overzicht Inzichten: aanvragen van de laatste 7 dagen uit beide tabellen.
    const week = new Date(); week.setHours(0, 0, 0, 0); week.setDate(week.getDate() - 6);
    await page.goto('/admin/inzichten/kerncijfers');
    const card = page.locator('button.measure', { hasText: 'Claimverloop' }).locator('strong');
    await expect(card).toHaveText(/^\d/);
    const w = await counts(week.toISOString());
    expect(await num(card)).toBe(w.n + w.o);

    // Claimverloop, standaard 30 dagen.
    await page.goto('/admin/inzichten/claimverloop');
    const total = page.getByText('Totaal claims', { exact: true }).locator('xpath=following-sibling::p[1]');
    const ok = page.getByText('Goedgekeurd/Geverifieerd', { exact: true }).locator('xpath=following-sibling::p[1]');
    await expect(total).toBeVisible();
    const m = await counts(ago(30));
    const ui = { total: await num(total), ok: await num(ok) };
    console.log(`claimverloop 30 dagen: UI ${ui.total} totaal / ${ui.ok} goedgekeurd; restaurant_claims ${m.n}/${m.nOk}, claim_requests ${m.o}/${m.oOk}`);
    expect.soft(ui.total, 'totaal = restaurant_claims + claim_requests').toBe(m.n + m.o);
    expect.soft(ui.ok, 'goedgekeurd uit beide bronnen').toBe(m.nOk + m.oOk);
    const recent = page.locator('table', { has: page.getByRole('columnheader', { name: 'Status' }) }).filter({ hasNot: page.getByRole('columnheader', { name: 'Toegevoegd door' }) });
    await expect(recent.getByRole('row', { name: /D-Claimbistro Een/ }), 'nieuwe claim staat in Recente claims').toBeVisible();
    await expect(recent.getByRole('row', { name: /D-Claimbistro Drie/ }), 'legacy aanvraag staat in Recente claims').toBeVisible({ timeout: 3000 });
  });

  test('dekking per stad komt overeen met de restaurants in die stad', async ({ page }) => {
    const rows = await db<{ is_active: boolean; claimed_by_owner_id: string | null; geo_lat: number | null }>(`restaurants?city_id=eq.${C.dek.id}&select=is_active,claimed_by_owner_id,geo_lat`);
    const total = rows.length, active = rows.filter((r) => r.is_active).length, claimed = rows.filter((r) => r.claimed_by_owner_id).length, geo = rows.filter((r) => r.geo_lat).length;
    expect([total, active, claimed, geo]).toEqual([4, 3, 2, 3]);
    const score = Math.round((geo / total) * 40 + (active / total) * 30 + (claimed / total) * 30);

    await page.goto('/admin/inzichten/dekking-per-stad');
    const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: C.dek.name, exact: true }) });
    await expect(row.locator('td')).toHaveText([C.dek.name, String(total), String(active), String(claimed), String(geo), `${score}%`]);
    await row.click();
    for (const r of REST.filter((x) => x.city === C.dek.id)) await expect(page.getByRole('row', { name: new RegExp(r.name) })).toBeVisible();
    await expect(page.getByRole('row', { name: /D-Dekking/ })).toHaveCount(total);
  });

  test('gebruiker zoeken via de lijst en via Cmd+K opent hetzelfde profiel en behoudt de terugweg', async ({ page }) => {
    const u = U(1);
    expect(await count('profiles', `id=eq.${u.id}&email=eq.${u.email}`)).toBe(1);
    await page.goto('/admin/inzichten/gebruikers');
    const search = page.getByLabel('Zoek gebruikers');
    await search.fill('d-zoekproef');
    await expect(page.getByText('1 gebruikers')).toBeVisible();
    await page.getByRole('row', { name: new RegExp(u.name) }).click();
    const profile = page.getByRole('dialog', { name: u.name });
    await expect(profile).toContainText(u.email);
    await expect(profile).toContainText('Nog geen reviews geschreven');
    const fromList = await profile.innerText();
    await page.keyboard.press('Escape');
    await expect(profile).toBeHidden();
    await expect(page).toHaveURL(/\/admin\/inzichten\/gebruikers$/);
    await expect(search).toHaveValue('d-zoekproef');

    await (await openSearch(page)).fill('d-zoekproef');
    await page.getByRole('option', { name: new RegExp(u.name) }).click();
    await expect.poll(() => profile.innerText()).toBe(fromList);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/admin\/inzichten\/gebruikers$/);
    await expect(search).toHaveValue('d-zoekproef');

    // From another page the search keeps that page as well.
    await page.goto('/admin/systeem/instellingen');
    await (await openSearch(page)).fill('d-zoekproef');
    await page.getByRole('option', { name: new RegExp(u.name) }).click();
    await expect(profile).toContainText(u.email);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/admin\/systeem\/instellingen$/);
  });

  test('gebruikersgedrag: actief binnen 30 dagen, inactief na 90 dagen zonder review', async ({ page }) => {
    await page.goto('/admin/inzichten/gebruikersgedrag');
    const active = page.getByText('Actief (30d)', { exact: true }).locator('xpath=preceding-sibling::p[1]');
    await expect(active).toBeVisible();
    const reviewers = new Set((await db<{ user_id: string }>(`reviews?created_at=gte.${ago(30)}&select=user_id`)).map((r) => r.user_id));
    expect(reviewers.has(U(4).id)).toBe(true);
    expect(reviewers.has(U(5).id)).toBe(false);
    expect(await num(active)).toBe(reviewers.size);

    await page.getByRole('tab', { name: /Inactief/ }).click();
    const stil = page.getByRole('row', { name: new RegExp(U(5).name) });
    await expect(stil).toContainText('100d');
    await expect(stil).toContainText(U(5).email);
    await expect(page.getByRole('row', { name: new RegExp(U(4).name) })).toHaveCount(0);
    await expect(page.getByRole('row', { name: new RegExp(U(6).name) })).toHaveCount(0);
  });

  test('gebruikersgedrag laat twee perioden en een lege periode vergelijken', async ({ page }) => {
    await page.goto('/admin/inzichten/gebruikersgedrag');
    await expect(page.getByText('Actief (30d)', { exact: true })).toBeVisible();
    await expect(page.getByRole('combobox').or(page.getByRole('button', { name: /dagen|periode/i })), 'een periodekeuze').toBeVisible({ timeout: 3000 });
  });

  test('verlooprisico: grens van 30 en 90 dagen inactiviteit', async ({ page }) => {
    await page.goto('/admin/inzichten/verlooprisico');
    const high = page.getByRole('row', { name: /D-Verloop 90/ });
    await expect(high).toContainText('Hoog');
    await expect(high).toContainText(U(2).email);
    await expect(high).toContainText('90d');
    const medium = page.getByRole('row', { name: /D-Verloop 30/ });
    await expect(medium).toContainText('Medium');
    await expect(medium).toContainText('30d');
    await expect(page.getByRole('row', { name: /D-Verloop 29/ })).toHaveCount(0);
    await expect(page.getByRole('row', { name: /D-Dekking Een/ }), 'recent bijgewerkt: geen risico').toHaveCount(0);
  });

  test('verlooprisico opent de juiste eigenaar', async ({ page }) => {
    await page.goto('/admin/inzichten/verlooprisico');
    const high = page.getByRole('row', { name: /D-Verloop 90/ });
    await expect(high).toBeVisible();
    await high.getByText(U(2).email).click();
    await expect(page.getByRole('dialog', { name: U(2).name }).or(page.locator('main h1', { hasText: 'D-Verloop 90' })), 'eigenaar of restaurant geopend').toBeVisible({ timeout: 3000 });
  });
});

/* ---------------------------------------------------------------- Catalogus */

test.describe('Catalogus (echte database)', () => {
  test('gerecht bewerken houdt de koppelingen en de indeling', async ({ page }) => {
    await page.goto('/admin/catalogus/gerechten');
    await page.getByPlaceholder('Zoek gerechten...').fill('D-testgerecht bami');
    const row = page.getByRole('row', { name: /D-testgerecht bami/i });
    await expect(row).toHaveCount(1);
    await row.getByRole('button').first().click();
    const dialog = page.getByRole('dialog', { name: 'Gerecht bewerken' });
    await dialog.getByRole('textbox').first().fill('D-testgerecht bami goreng');
    await dialog.getByPlaceholder('italiaans, pasta...').fill('d-wok');
    await dialog.getByPlaceholder('italiaans, pasta...').press('Enter');
    await dialog.getByRole('switch').nth(1).click();
    await dialog.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Gerecht bijgewerkt')).toBeVisible();

    const [d] = await db<{ name: string; slug: string; cuisine_tags: string[]; synonyms: string[]; is_vegetarian: boolean }>(`dishes?id=eq.${DISH.bami.id}&select=name,slug,cuisine_tags,synonyms,is_vegetarian`);
    expect(d).toEqual({ name: 'D-testgerecht bami goreng', slug: DISH.bami.slug, cuisine_tags: ['indonesisch', 'd-wok'], synonyms: ['d-bami'], is_vegetarian: true });
    const links = await db<{ restaurant_id: string }>(`restaurant_dishes?dish_id=eq.${DISH.bami.id}&select=restaurant_id&order=restaurant_id`);
    expect(links.map((l) => l.restaurant_id)).toEqual([R(17), R(18)]);
    expect(await count('admin_activity_logs', `entity_id=eq.${DISH.bami.id}&action_type=eq.update&user_id=eq.${ADMIN_ID}`)).toBe(1);
    await page.getByPlaceholder('Zoek gerechten...').fill('bami goreng');
    await expect(page.getByRole('row', { name: /D-testgerecht bami goreng/i })).toContainText('Veg');
    // The cuisine link (cuisine_dishes, by slug) must still reach the renamed dish.
    expect(await count('cuisine_dishes', `cuisine=eq.D-Indisch&dish_slug=eq.${d.slug}`), 'keukenkoppeling D-Indisch na hernoemen').toBe(1);
  });

  test('bekend om: koppelen en verwijderen bij de juiste vestiging', async ({ page }) => {
    await page.goto('/admin/catalogus/bekend-om');
    await page.getByPlaceholder('Zoek restaurant...').fill('D-Ketenbistro');
    await page.getByRole('combobox').filter({ hasText: 'Selecteer restaurant' }).click();
    await expect(page.getByRole('option', { name: /D-Ketenbistro/ })).toHaveCount(2);
    await page.getByRole('option', { name: new RegExp(`D-Ketenbistro.*${C.b.name}`) }).click();
    await expect(page.getByText('0 gerechten gekoppeld')).toBeVisible();
    await page.getByRole('button', { name: 'Gerecht Toevoegen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gerecht Toevoegen' });
    await dialog.getByPlaceholder('Zoek gerecht...').fill('D-testgerecht sat');
    await dialog.getByText(DISH.sate.name, { exact: true }).click();
    await dialog.getByRole('button', { name: 'Toevoegen' }).click();
    await expect(page.getByText('Gerecht toegevoegd')).toBeVisible();
    const row = page.getByRole('row', { name: new RegExp(DISH.sate.name) });
    await row.getByRole('switch').click();
    await expect(page.getByText('Gerecht gemarkeerd als "Bekend om"')).toBeVisible();

    const onB = await db<{ is_signature: boolean; status: string; source: string }>(`restaurant_dishes?restaurant_id=eq.${R(6)}&dish_id=eq.${DISH.sate.id}&select=is_signature,status,source`);
    expect(onB).toEqual([{ is_signature: true, status: 'verified_by_owner', source: 'admin' }]);
    expect(await count('restaurant_dishes', `restaurant_id=eq.${R(5)}`), 'andere vestiging blijft leeg').toBe(0);
    await expect(page.getByText('1/5 bekend om')).toBeVisible();

    await row.getByTitle('Verwijderen').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Bevestigen' }).click();
    await expect(page.getByText('Gerecht verwijderd')).toBeVisible();
    expect(await count('restaurant_dishes', `restaurant_id=eq.${R(6)}`)).toBe(0);
    await expect(page.getByText('Nog geen gerechten gekoppeld')).toBeVisible();
  });

  test('stad wijzigen houdt de regio en toont de keuzelijst juist', async ({ page }) => {
    await page.goto('/admin/catalogus/steden');
    await page.getByPlaceholder('Zoek steden...').fill('D-Regiostad');
    const row = page.getByRole('row', { name: /D-Regiostad/ });
    await expect(row).toContainText('Nederland');
    await row.getByRole('button').first().click();
    const dialog = page.getByRole('dialog', { name: 'Stad bewerken' });
    await dialog.getByRole('textbox').fill('D-Regiostad Noord');
    await dialog.getByRole('combobox').click();
    await expect(page.getByRole('option')).toHaveText(['Nederland', 'België', 'Duitsland', 'Frankrijk', 'Spanje']);
    await page.getByRole('option', { name: 'België' }).click();
    await dialog.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Stad bijgewerkt')).toBeVisible();

    const [c] = await db<{ name: string; slug: string; country_code: string; province: string | null }>(`cities?id=eq.${C.regio.id}&select=name,slug,country_code,province`);
    expect(c).toEqual({ name: 'D-Regiostad Noord', slug: C.regio.slug, country_code: 'BE', province: 'D-Provincie' });
    await page.reload();
    await page.getByPlaceholder('Zoek steden...').fill('D-Regiostad');
    const again = page.getByRole('row', { name: /D-Regiostad Noord/ });
    await expect(again).toContainText('België');
    await again.getByRole('button').first().click();
    await expect(page.getByRole('dialog', { name: 'Stad bewerken' }).getByRole('combobox')).toHaveText('België');
    await page.keyboard.press('Escape');
    await expect(again, 'gekoppelde regio zichtbaar').toContainText('D-Provincie', { timeout: 3000 });
  });

  test('testbezoek beoordelen werkt de status bij en verwijst naar Collecties', async ({ page }) => {
    await arrange('test_visit_requests', { id: uid(K.visit, 1), restaurant_id: R(15), status: 'requested', owner_note: 'D-graag onaangekondigd langskomen' });
    await page.goto('/admin/catalogus/testbezoeken');
    const row = page.locator('div.rounded-lg.border', { has: page.getByRole('link', { name: 'D-Testbezoekbistro' }) }).last();
    await expect(row).toContainText('Aangevraagd');
    await expect(row).toContainText('Eigenaar: D-graag onaangekondigd langskomen');
    await row.getByPlaceholder('Feedback voor de eigenaar (zichtbaar voor hen)').fill('D-Smaakvol en vriendelijk');
    await row.getByPlaceholder('Interne notitie').fill('D-intern');
    await row.getByLabel('Bezocht op').fill('2026-12-10');
    await row.getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText('Opgeslagen')).toBeVisible();

    const [v] = await db<{ status: string; visited_on: string; feedback: string; admin_note: string; decided_at: string | null }>(`test_visit_requests?id=eq.${uid(K.visit, 1)}&select=status,visited_on,feedback,admin_note,decided_at`);
    expect(v).toMatchObject({ status: 'approved', visited_on: '2026-12-10', feedback: 'D-Smaakvol en vriendelijk', admin_note: 'D-intern' });
    expect(v.decided_at).toMatch(/^\d{4}-/);
    await expect(page.getByRole('link', { name: 'D-Testbezoekbistro' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Alles' }).click();
    await expect(page.locator('div.rounded-lg.border', { has: page.getByRole('link', { name: 'D-Testbezoekbistro' }) }).last()).toContainText('Goedgekeurd');
    // No automatic collection entry: the admin adds the restaurant under Collecties.
    expect(await count('collection_restaurants', `restaurant_id=eq.${R(15)}`)).toBe(0);
    await page.getByRole('link', { name: 'Collecties' }).click();
    await expect(page).toHaveURL(/\/admin\/catalogus\/collecties$/);
  });

  test('gerecht aan een keuken koppelen zet het restaurant op de keukenpagina, ontkoppelen haalt het eraf', async ({ page }) => {
    await arrange('seo_landing_pages', {
      id: uid(K.page, 1), slug: CUISINE_PAGE, city_id: C.a.id, page_kind: 'cuisine', cuisine: 'D-Keuken', is_active: true,
      meta_title: 'D-Keuken eten in D-Teststad Aa | Dishloopr', meta_description: 'D-proefpagina', h1_title: 'D-Keuken eten in D-Teststad Aa',
    });
    const onPage = async () => (await visitorRpc<{ restaurant_id: string }[]>('page_restaurant_ids', { p_page_slug: CUISINE_PAGE })).map((r) => r.restaurant_id);
    expect(await onPage()).not.toContain(R(16));

    await page.goto('/admin/catalogus/keukens');
    await page.getByLabel('Keuken', { exact: true }).fill('D-Keuken');
    await page.getByLabel('Gerecht-slug', { exact: true }).fill(DISH.k3.slug);
    await page.getByRole('button', { name: 'Toevoegen' }).click();
    await expect(page.getByRole('button', { name: `${DISH.k3.slug} verwijderen` })).toBeVisible();
    expect(await count('cuisine_dishes', 'cuisine=eq.D-Keuken')).toBe(3);
    expect(await onPage()).toContain(R(16));
    await page.goto('/eten/' + CUISINE_PAGE);
    await expect(page.getByText('D-Keukenbistro').first()).toBeVisible({ timeout: 15_000 });

    await page.goto('/admin/catalogus/keukens');
    await page.getByRole('button', { name: `${DISH.k3.slug} verwijderen` }).click();
    await expect(page.getByRole('button', { name: `${DISH.k3.slug} verwijderen` })).toHaveCount(0);
    expect(await count('cuisine_dishes', 'cuisine=eq.D-Keuken')).toBe(2);
    expect(await onPage()).not.toContain(R(16));
    await page.goto('/eten/' + CUISINE_PAGE);
    await expect(page.getByRole('heading', { name: /D-Keuken eten in D-Teststad Aa/ }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('D-Keukenbistro')).toHaveCount(0);
  });
});

/* ------------------------------------------------------------------ Systeem */

test.describe('Systeem (echte database)', () => {
  test('instelling opslaan blijft na herladen en is te herstellen', async ({ page }) => {
    const id = uid(K.setting, 1);
    await arrange('app_settings', { id, key: 'd_testinstelling', value: 'aan', description: 'D-proefinstelling, mag weg' });
    await page.goto('/admin/systeem/instellingen');
    const input = page.getByLabel('d_testinstelling');
    const save = input.locator('xpath=ancestor::div[contains(@class,"gap-3")][1]').getByRole('button');
    await expect(input).toHaveValue('aan');
    await expect(save).toBeDisabled();
    await input.fill('uit');
    await save.click();
    await expect(page.getByText('Instelling opgeslagen')).toBeVisible();
    expect((await db<{ value: string }>(`app_settings?id=eq.${id}&select=value`))[0].value).toBe('uit');
    expect(await count('admin_activity_logs', `entity_id=eq.${id}&entity_type=eq.setting&details->>new_value=eq.uit`)).toBe(1);

    await page.reload();
    await expect(page.getByLabel('d_testinstelling')).toHaveValue('uit');
    await page.getByLabel('d_testinstelling').fill('aan');
    await save.click();
    await expect(page.getByText('Instelling opgeslagen')).toBeVisible();
    expect((await db<{ value: string }>(`app_settings?id=eq.${id}&select=value`))[0].value).toBe('aan');
    await page.reload();
    await expect(page.getByLabel('d_testinstelling')).toHaveValue('aan');
  });

  test('rollen: toekennen en intrekken met een testaccount, zonder adminrol geweigerd', async ({ page, browser }) => {
    const u = U(3);
    const s = await signIn(u);
    // Without the admin role: the database refuses a role change and admin-only data.
    const self = await asUser(s, '/rest/v1/user_roles', { method: 'POST', body: JSON.stringify({ user_id: u.id, role: 'admin' }) });
    expect(self.status).toBe(403);
    const report = await asUser(s, '/rest/v1/rpc/search_log_report', { method: 'POST', body: JSON.stringify({ p_days: 7, p_only_zero: false }) });
    expect(report.ok).toBe(false);
    expect(await report.text()).toContain('alleen voor admins');
    const other = await userPage(browser, s);
    await other.goto('/admin/systeem/rollen');
    await expect(other.getByRole('heading', { name: 'Toegang geweigerd' })).toBeVisible();

    await page.goto('/admin/systeem/rollen');
    await page.getByRole('button', { name: 'Rol toekennen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Rol toekennen aan gebruiker' });
    await dialog.getByRole('combobox').first().click();
    await page.getByRole('option', { name: 'Admin' }).click();
    await dialog.getByRole('combobox').nth(1).click();
    await page.getByRole('option', { name: u.name }).click();
    await dialog.getByRole('button', { name: 'Toekennen' }).click();
    await expect(page.getByText('Rol toegevoegd')).toBeVisible();
    expect(await count('user_roles', `user_id=eq.${u.id}&role=eq.admin`)).toBe(1);
    expect(await count('admin_activity_logs', `entity_id=eq.${u.id}&action_type=eq.assign&details->>role=eq.admin`)).toBe(1);
    expect(await count('user_roles', `user_id=eq.${ADMIN_ID}&role=eq.admin`), 'testbeheerder ongemoeid').toBe(1);

    await other.reload();
    await expect(other.getByRole('navigation', { name: 'Hoofdmenu' })).toBeVisible();
    await expect(other.getByRole('heading', { name: 'Toegang geweigerd' })).toHaveCount(0);

    await page.getByPlaceholder('Zoek gebruikers...').fill(u.name);
    const adminRow = page.getByRole('row').filter({ hasText: u.name }).filter({ hasText: 'Admin' });
    await adminRow.getByRole('button').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Bevestigen' }).click();
    await expect(page.getByText('Rol verwijderd')).toBeVisible();
    expect(await count('user_roles', `user_id=eq.${u.id}&role=eq.admin`)).toBe(0);
    expect(await count('user_roles', `user_id=eq.${u.id}&role=eq.user`), 'gewone rol blijft').toBe(1);

    await other.reload();
    await expect(other.getByRole('heading', { name: 'Toegang geweigerd' })).toBeVisible();
    await other.context().close();
  });

  test('logboek toont een bekende testactie met actor, tijd en het juiste restaurant', async ({ page }) => {
    await arrange('admin_activity_logs', {
      id: uid(K.log, 1), user_id: ADMIN_ID, action_type: 'update', entity_type: 'restaurant', entity_id: R(13),
      entity_name: 'D-Logboekbistro', details: { veld: 'd-proef', van: 'oud', naar: 'nieuw' }, created_at: new Date().toISOString(),
    });
    await page.goto('/admin/systeem/logboek');
    await page.getByRole('combobox').filter({ hasText: 'Alle entiteiten' }).click();
    await page.getByRole('option', { name: 'Restaurant' }).click();
    await page.getByRole('combobox').filter({ hasText: 'Alle acties' }).click();
    await page.getByRole('option', { name: 'Bijgewerkt' }).click();
    const row = page.getByRole('row', { name: /D-Logboekbistro/ });
    await expect(row.locator('td')).toHaveText([/^(Zojuist|\dm geleden)$/, 'beheer@test.example', 'update', 'restaurant', 'D-Logboekbistro', /d-proef/]);

    await page.goto(`/admin/restaurants/${R(13)}/logboek`);
    await expect(page.locator('main h1')).toHaveText('D-Logboekbistro');
    await expect(page.getByRole('main')).toContainText('Gin Beheer');
    await expect(page.getByRole('main')).toContainText('update');
    await page.goto(`/admin/restaurants/${R(14)}/logboek`);
    await expect(page.locator('main h1')).toHaveText('D-Stillebistro');
    await expect(page.getByText('Nog geen handelingen vastgelegd.')).toBeVisible();
  });

  test('fouten: bekende testfout met context, zonder geheime gegevens', async ({ page }) => {
    const token = randomUUID();
    await arrange('error_logs', {
      id: uid(K.err, 1), user_id: null, message: 'D-testfout: afmeldpagina kon niet laden',
      stack: 'TypeError: D-testfout\n    at UnsubscribePage (UnsubscribePage.tsx:42:7)', component_stack: '\n    at UnsubscribePage\n    at App',
      route: `/afmelden?t=${token}`, user_agent: 'D-proefbrowser/1.0', app_version: 'd-1.2.3', metadata: {}, created_at: ago(0, 60_000),
    });
    await page.goto('/admin/systeem/fouten');
    await page.getByPlaceholder('Zoek in message, stack of route...').fill('D-testfout');
    const row = page.getByRole('row', { name: /D-testfout: afmeldpagina/ });
    await expect(row).toHaveCount(1);
    await expect(row.locator('td').first()).toHaveText('1');
    await row.click();
    const dialog = page.getByRole('dialog', { name: 'D-testfout: afmeldpagina kon niet laden' });
    for (const t of ['/afmelden', 'd-1.2.3', 'D-proefbrowser/1.0', 'anoniem', 'UnsubscribePage.tsx:42:7']) await expect(dialog).toContainText(t);
    expect(await count('error_logs', `id=eq.${uid(K.err, 1)}`)).toBe(1);
    await expect(page.getByText(token, { exact: false }), 'afmeldtoken uit de route niet zichtbaar').toHaveCount(0, { timeout: 2000 });
  });

  test('fouten: een nieuwe crash op een afmeldlink slaat het token niet op en toont het niet', async ({ page, browser }) => {
    const token = randomUUID();
    const message = `D-echtfout ${randomUUID().slice(0, 8)}`;
    // Anonymous visitor opens an unsubscribe link; the page module is swapped for one that throws while rendering,
    // so the app's own ErrorBoundary reports the crash to error_logs.
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const visitor = await ctx.newPage();
    await visitor.route(/\/src\/pages\/UnsubscribePage\.tsx/, (r) => r.fulfill({
      contentType: 'application/javascript',
      body: `export default function DCrash() { throw new Error(${JSON.stringify(message)}); }`,
    }));
    await visitor.goto(`/afmelden?t=${token}`);
    await expect(visitor.getByText('Er ging iets mis')).toBeVisible();
    await expect.poll(() => count('error_logs', `message=eq.${encodeURIComponent(message)}`), { timeout: 10_000 }).toBeGreaterThan(0);
    await ctx.close();

    const rows = await db<Record<string, unknown>>(`error_logs?message=eq.${encodeURIComponent(message)}&select=*`);
    expect(rows.every((r) => r.route === '/afmelden'), 'route zonder query').toBe(true);
    expect(JSON.stringify(rows), 'token niet in de database').not.toContain(token);

    await page.goto('/admin/systeem/fouten');
    await page.getByPlaceholder('Zoek in message, stack of route...').fill(message);
    const row = page.getByRole('row', { name: new RegExp(message) });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('/afmelden');
    await row.click();
    const dialog = page.getByRole('dialog', { name: message });
    await expect(dialog).toContainText('/afmelden');
    await expect(page.getByText(token, { exact: false }), 'token niet op de pagina').toHaveCount(0);
  });

  test('API-bescherming: gebruik, limieten en noodstop met herstel', async ({ page }) => {
    const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
    await arrange('rate_limit_log', [
      ...[1, 2, 3].map((n) => ({ id: uid(K.rate, n), identifier: 'd-ip-een', function_name: 'd-testfunctie', created_at: at(10) })),
      { id: uid(K.rate, 4), identifier: 'd-ip-twee', function_name: 'd-testfunctie', created_at: at(10) },
      ...[5, 6].map((n) => ({ id: uid(K.rate, n), identifier: 'd-ip-een', function_name: 'd-testfunctie', created_at: at(300) })),
    ]);
    killSwitchBackup = await db<{ key: string; value: string }>(`app_settings?${killSwitchKeys}&select=key,value`);
    try {
      await page.goto('/admin/systeem/api-bescherming');
      await expect(page.locator('tr', { hasText: 'd-testfunctie' }).locator('td')).toHaveText(['d-testfunctie', '4', '6', '2']);
      await expect(page.locator('div', { hasText: /^d-ip-eend-testfunctie3×$/ })).toBeVisible();
      await expect(page.locator('div', { hasText: /^d-ip-twee.*1×$/ }).last()).toBeVisible();

      const ai = page.getByRole('switch').nth(1);
      await expect(ai).toBeChecked();
      await ai.click();
      await expect(page.getByText('ai_features_enabled = false')).toBeVisible();
      await expect(page.getByText('AI staat uit.')).toBeVisible();
      const [row] = await db<{ value: string }>('app_settings?key=eq.ai_features_enabled&select=value');
      expect(row.value).toBe('false');

      // The edge functions read the same switch: an AI function should now answer 503 before anything else.
      const res = await fetch(`${URL_}/functions/v1/ai-recommendations`, { method: 'POST', headers: { apikey: ANON, authorization: `Bearer ${ANON}`, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'surprise' }) });
      const body = await res.text();
      console.log(`noodstop uit, ai-recommendations: ${res.status} ${body.slice(0, 120)}`);
      expect.soft(res.status, 'AI-functie geblokkeerd door de noodstop').toBe(503);

      await page.reload();
      await expect(page.locator('tr', { hasText: 'd-testfunctie' })).toBeVisible();
      expect.soft(await page.getByRole('switch').nth(1).isChecked(), 'na herladen staat AI nog uit').toBe(false);

      // Herstel via de UI tot de database weer 'true' bevat.
      for (let i = 0; i < 2 && (await db<{ value: string }>('app_settings?key=eq.ai_features_enabled&select=value'))[0].value !== 'true'; i++) {
        await page.getByRole('switch').nth(1).click();
        await expect(page.getByText(/ai_features_enabled = (true|false)/).last()).toBeVisible();
        await page.waitForTimeout(300);
      }
      expect((await db<{ value: string }>('app_settings?key=eq.ai_features_enabled&select=value'))[0].value).toBe('true');
      await expect(page.getByText('AI staat uit.')).toHaveCount(0);
    } finally {
      await restoreKillSwitches();
    }
  });

  test('CSV exporteren: kolommen, Nederlandse tekens, rijtelling en weigering zonder rechten', async ({ page, browser }) => {
    await page.goto('/admin/systeem/csv-exporteren');
    const exportRow = (desc: string) => page.locator('div.rounded-lg.border', { hasText: desc }).last();

    const before = await count('cities');
    const [dl] = await Promise.all([page.waitForEvent('download'), exportRow('Alle steden met land en status.').getByRole('button').click()]);
    const csv = fs.readFileSync(await dl.path(), 'utf8');
    const after = await count('cities');
    expect(dl.suggestedFilename()).toMatch(/^dishloopr-cities-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).split('\n');
    expect(lines[0]).toBe('id,name,slug,country_code,is_active,created_at');
    expect(lines.length - 1).toBeGreaterThanOrEqual(Math.min(before, after));
    expect(lines.length - 1).toBeLessThanOrEqual(Math.max(before, after));
    expect(lines.find((l) => l.startsWith(C.exp.id))).toMatch(new RegExp(`^${C.exp.id},${C.exp.name},d-exportstad,NL,true,`));
    await expect(page.getByText(`${lines.length - 1} rijen geëxporteerd als CSV`)).toBeVisible();

    // Persoonsgegevens: eerst bevestigen, daarna vastgelegd in het logboek met het aantal rijen.
    const pBefore = await count('profiles');
    await exportRow('Geregistreerde gebruikers').getByRole('button').click();
    const confirm = page.getByRole('alertdialog', { name: /Persoonsgegevens exporteren/ });
    await expect(confirm).toContainText('Gebruikersprofielen');
    const [pdl] = await Promise.all([page.waitForEvent('download'), confirm.getByRole('button', { name: 'Ja, exporteer' }).click()]);
    const pcsv = fs.readFileSync(await pdl.path(), 'utf8').slice(1).split('\n');
    const pAfter = await count('profiles');
    expect(pcsv[0]).toBe('id,name,email,reviewer_level,total_reviews,helpful_votes,created_at');
    expect(pcsv.length - 1).toBeGreaterThanOrEqual(Math.min(pBefore, pAfter));
    expect(pcsv.find((l) => l.startsWith(U(1).id))).toContain(`${U(1).name},${U(1).email}`);
    await expect(page.getByText(`${pcsv.length - 1} rijen geëxporteerd als CSV`)).toBeVisible();
    const logs = await db<{ id: string; details: { row_count: number; dataset: string } }>(`admin_activity_logs?user_id=eq.${ADMIN_ID}&entity_name=eq.PII export: Gebruikersprofielen&created_at=gte.${ago(0, 120_000)}&select=id,details&order=created_at.desc&limit=1`);
    expect(logs[0].details).toMatchObject({ dataset: 'profiles', row_count: pcsv.length - 1 });
    await wipe('admin_activity_logs', `id=eq.${logs[0].id}`);

    // Zonder adminrol: geen exportscherm, en de database geeft alleen het eigen profiel.
    const s = await signIn(U(6));
    const other = await userPage(browser, s);
    await other.goto('/admin/systeem/csv-exporteren');
    await expect(other.getByRole('heading', { name: 'Toegang geweigerd' })).toBeVisible();
    await expect(other.getByText('Gebruikersprofielen')).toHaveCount(0);
    const own = await (await asUser(s, '/rest/v1/profiles?select=id,email')).json();
    expect(own).toEqual([{ id: U(6).id, email: U(6).email }]);
    await other.context().close();
  });
});
