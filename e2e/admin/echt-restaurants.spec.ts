// Group B proofs (Restaurants and Datakwaliteit) against the isolated test project: the admin acts in the
// UI, the database (real RLS, triggers, database functions and edge functions) is checked afterwards.
// Runs next to other groups on the same project: only own rows (uid kinds 0x50 to 0x5f, names "B-"),
// fixtures are read-only, and every own row is removed after each test.
import { test, expect, type Page } from '@playwright/test';
import { db, count, arrange } from './echt';
import { uid } from './mock-supabase.mjs';

const URL_ = process.env.TEST_SUPABASE_URL!;
const KEY = process.env.TEST_SUPABASE_SERVICE_KEY!;
if (URL_.includes('uktafmxojymsojqewzuy')) throw new Error('Weigering: productie');
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };

/** Remove own rows (service role, cleanup only). */
async function wipe(table: string, filter: string) {
  const res = await fetch(`${URL_}/rest/v1/${table}?${filter}`, { method: 'DELETE', headers: H });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
}

/** Remove own uploads from a storage bucket (service role, cleanup only). */
async function wipeStorage(bucket: string, prefix: string) {
  const res = await fetch(`${URL_}/storage/v1/object/list/${bucket}`, {
    method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ prefix, limit: 100 }),
  });
  if (!res.ok) return;
  const files = (await res.json()) as { name: string }[];
  if (!files.length) return;
  await fetch(`${URL_}/storage/v1/object/${bucket}`, {
    method: 'DELETE', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: files.map((f) => prefix + f.name) }),
  });
}

// A real 8x8 PNG and a one-page PDF, made here (no outside files).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFTEMLQkAZ1Q/wfmDy2AAAAAASUVORK5CYII=', 'base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

const K = { city: 0x50, rest: 0x51, dish: 0x52, link: 0x53, review: 0x54, fav: 0x55, menu: 0x56, chain: 0x57, run: 0x58, seo: 0x59 };
const C1 = uid(K.city, 1); // B-Stad
const C2 = uid(K.city, 2); // "Zeist" for the PDOK geocoder (it filters on the real city name; no fixture city has it)
const C3 = uid(K.city, 3); // B-Andere Stad, must stay untouched by city actions
const R = (n: number) => uid(K.rest, n);
const USER = (n: number) => uid(3, n); // fixture people, only referenced

/** One own restaurant: complete and visible unless overridden. */
const rest = (n: number, name: string, over: Record<string, unknown> = {}) => ({
  id: R(n), name, slug: `b-grp-${n}`, city_id: C1, address: `B-Laan ${n}`, postal_code: '3511 AA',
  phone: '030 000 0000', website_url: `https://b-grp-${n}.example`, website_status: 'ok', reservation_url: `https://reserveren.example/b-${n}`,
  geo_lat: 52.09, geo_lng: 5.12, images: [], cuisines: ['Italiaans'], ambience_tags: ['Gezellig'], opening_hours: { di: '12:00-22:00' },
  price_level: 2, rating: 4.2, review_count: 3, is_active: true, is_featured: false, is_top_listing: false,
  claimed_by_owner_id: null, needs_manual_review: false, ...over,
});

async function cleanup() {
  const mine = await db<{ id: string }>(`restaurants?city_id=in.(${C1},${C2},${C3})&select=id`);
  const ids = mine.map((r) => r.id);
  if (ids.length) {
    await wipe('restaurants_verborgen', `id=in.(${ids.join(',')})`);
    await wipe('admin_activity_logs', `entity_id=in.(${ids.join(',')})`);
  }
  await wipe('admin_activity_logs', 'entity_name=like.Bulk:*B-*');
  await wipe('seo_landing_pages', 'slug=like.b-grp-*');
  await wipe('restaurants', `city_id=in.(${C1},${C2},${C3})`);
  await wipe('restaurant_chains', 'slug=like.b-grp-*');
  await wipe('dishes', 'slug=like.b-grp-*');
  await wipe('cities', `id=in.(${C1},${C2},${C3})`);
}

test.beforeEach(async () => {
  await cleanup();
  await arrange('cities', [{ id: C1, name: 'B-Stad', slug: 'b-grp-stad', is_active: true }]);
});
test.afterEach(async () => { await cleanup(); });

/** The total in the list footer ("1 t/m 50 van 60"). */
async function listTotal(page: Page) {
  const foot = page.locator('.foot').filter({ hasText: ' van ' }).first();
  await expect(foot).toBeVisible();
  return Number((await foot.locator('span').first().innerText()).split(' van ')[1].replace(/\D/g, ''));
}
/** Click the confirm dialog of openConfirm (AlertDialog). */
async function confirmDialog(page: Page, accept: boolean) {
  const d = page.getByRole('alertdialog');
  await expect(d).toBeVisible();
  await d.getByRole('button', { name: accept ? 'Bevestigen' : 'Annuleren' }).click();
  await expect(d).toBeHidden();
}

/* ------------------------------------------------------------- Restaurants */

test.describe('Restaurants › Alle restaurants (echte database)', () => {
  // 75 own rows with varied properties, so every filter selects a different, known part.
  const rows = Array.from({ length: 75 }, (_, k) => {
    const i = k + 1;
    return rest(i, `B-Rij ${String(i).padStart(2, '0')}`, {
      is_active: i % 5 !== 0,
      claimed_by_owner_id: i % 4 === 0 ? USER(1) : null,
      is_featured: i % 6 === 0,
      website_url: i % 7 === 0 ? null : `https://b-grp-${i}.example`,
      website_status: i % 3 === 0 ? 'broken' : 'ok',
      geo_lat: i % 8 === 0 ? null : 52.09,
      reservation_url: i % 9 === 0 ? null : `https://reserveren.example/b-${i}`,
      needs_manual_review: i % 10 === 0,
      created_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
    });
  });
  // The same conditions as FILTERS in RestaurantsPage, for the database check.
  const DBF: Record<string, string> = {
    zichtbaar: 'is_active=eq.true', verborgen: 'is_active=eq.false', geclaimd: 'claimed_by_owner_id=not.is.null',
    ongeclaimd: 'claimed_by_owner_id=is.null', uitgelicht: 'is_featured=eq.true', 'geen-website': 'website_url=is.null',
    'dode-link': 'website_url=not.is.null&website_status=in.(broken,timeout)', 'geen-coords': 'geo_lat=is.null',
    'geen-reservering': 'reservation_url=is.null', nakijken: 'needs_manual_review=eq.true',
  };
  const LABEL: Record<string, string> = {
    zichtbaar: 'Zichtbaar', verborgen: 'Verborgen', geclaimd: 'Geclaimd', ongeclaimd: 'Niet geclaimd', uitgelicht: 'Uitgelicht',
    'geen-website': 'Zonder website', 'dode-link': 'Dode link', 'geen-coords': 'Zonder coördinaten', 'geen-reservering': 'Zonder reserveringslink', nakijken: 'Nakijken',
  };
  const filterBtn = (page: Page, id: string) => page.locator('.filterline button').filter({ hasText: new RegExp('^' + LABEL[id] + '( |$)') });

  test.beforeEach(async () => { await arrange('restaurants', rows); });

  test('tien filters met stad, zoekterm en pagina tellen als de database', async ({ page }) => {
    await page.goto('/admin/restaurants');
    await page.getByLabel('Stad').selectOption(C1);
    await page.getByLabel('Zoek restaurant').fill('B-Rij');
    await expect(page).toHaveURL(/q=B-Rij/);
    await expect(page).toHaveURL(new RegExp('city=' + C1));
    expect(await listTotal(page)).toBe(75);

    // Page 2 of the combined selection.
    await page.getByRole('button', { name: 'Volgende pagina' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator('.foot span').first()).toHaveText('51 t/m 75 van 75');

    const seen: Record<string, number> = {};
    for (const id of Object.keys(DBF)) {
      await filterBtn(page, id).click();
      await expect(filterBtn(page, id)).toHaveAttribute('aria-pressed', 'true');
      await expect(page).not.toHaveURL(/page=2/); // a filter change starts at page 1
      const want = await count('restaurants', `city_id=eq.${C1}&name=ilike.*B-Rij*&${DBF[id]}`);
      expect(want).toBeGreaterThan(0);
      await expect.poll(() => listTotal(page)).toBe(want);
      seen[id] = want;
      await filterBtn(page, id).click();
      await expect(filterBtn(page, id)).toHaveAttribute('aria-pressed', 'false');
    }
    expect(seen).toEqual({ zichtbaar: 60, verborgen: 15, geclaimd: 18, ongeclaimd: 57, uitgelicht: 12, 'geen-website': 10, 'dode-link': 22, 'geen-coords': 9, 'geen-reservering': 8, nakijken: 7 });

    // Two filters together, and a filter that excludes its opposite.
    await filterBtn(page, 'zichtbaar').click();
    await filterBtn(page, 'geclaimd').click();
    await expect.poll(() => listTotal(page)).toBe(await count('restaurants', `city_id=eq.${C1}&is_active=eq.true&claimed_by_owner_id=not.is.null`));
    await filterBtn(page, 'verborgen').click();
    await expect(filterBtn(page, 'zichtbaar')).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => listTotal(page)).toBe(await count('restaurants', `city_id=eq.${C1}&is_active=eq.false&claimed_by_owner_id=not.is.null`));
  });

  test('selectie verbergen, tonen en nakijken; rijactie; toevoegen; Terug houdt de filters', async ({ page }) => {
    await page.goto(`/admin/restaurants?city=${C1}&q=B-Rij+0`);
    expect(await listTotal(page)).toBe(9);
    const pick = async () => {
      await page.getByLabel('Selecteer B-Rij 02').check();
      await page.getByLabel('Selecteer B-Rij 03').check();
      await expect(page.locator('.bulk')).toContainText('2 geselecteerd');
    };
    const bulk = async (label: string) => {
      await page.locator('.bulk').getByRole('button', { name: label }).click();
      const d = page.getByRole('dialog', { name: label });
      await expect(d).toContainText('2 restaurants aanpassen?');
      await d.getByRole('button', { name: label }).click();
      await expect(page.getByText('Selectie bijgewerkt').first()).toBeVisible();
    };
    const two = `id=in.(${R(2)},${R(3)})`;

    await pick();
    await bulk('Verbergen');
    expect(await count('restaurants', `${two}&is_active=eq.false`)).toBe(2);
    expect(await count('restaurants_verborgen', `${two}&reden=eq.verborgen door admin`)).toBe(2);
    expect(await count('restaurants', `city_id=eq.${C1}&is_active=eq.false`)).toBe(17); // 15 + 2, nothing else changed
    await expect(page.locator('tr', { hasText: 'B-Rij 02' })).toContainText('Verborgen');

    await pick();
    await bulk('Zichtbaar maken');
    expect(await count('restaurants', `${two}&is_active=eq.true`)).toBe(2);
    expect(await count('restaurants_verborgen', two)).toBe(0);

    await pick();
    await bulk('Nakijken');
    expect(await count('restaurants', `${two}&needs_manual_review=eq.true`)).toBe(2);
    expect(await count('restaurants', `city_id=eq.${C1}&needs_manual_review=eq.true`)).toBe(9); // 7 + 2

    // Row action: feature one restaurant.
    await page.getByRole('button', { name: 'Acties voor B-Rij 04' }).click();
    const rowDialog = page.getByRole('dialog', { name: 'B-Rij 04' });
    await rowDialog.getByRole('button', { name: 'Uitgelicht aanzetten' }).click();
    await expect(page.getByText('B-Rij 04 bijgewerkt')).toBeVisible();
    const [r4] = await db<{ is_featured: boolean; is_top_listing: boolean }>(`restaurants?id=eq.${R(4)}&select=is_featured,is_top_listing`);
    expect(r4).toEqual({ is_featured: true, is_top_listing: false });
    await expect(page.locator('tr', { hasText: 'B-Rij 04' })).toContainText('Uitgelicht');

    // Add a restaurant through the form.
    await page.locator('header, .head').getByRole('button', { name: 'Toevoegen' }).first().click();
    const add = page.getByRole('dialog');
    await add.getByLabel('Naam *').fill('B-Nieuw Toegevoegd');
    await add.getByLabel('Adres *').fill('B-Straat 9');
    await add.getByRole('combobox').first().click();
    await page.getByRole('option', { name: 'B-Stad' }).click();
    await add.getByRole('button', { name: 'Toevoegen' }).click();
    await expect(page.getByText('Restaurant toegevoegd!')).toBeVisible();
    const added = await db<{ slug: string; is_active: boolean; added_by_source: string; address: string }>(`restaurants?city_id=eq.${C1}&name=eq.B-Nieuw Toegevoegd&select=slug,is_active,added_by_source,address`);
    expect(added).toEqual([{ slug: 'b-nieuw-toegevoegd', is_active: true, added_by_source: 'admin', address: 'B-Straat 9' }]);

    // Back from a restaurant page returns to the same filtered list.
    await page.goto(`/admin/restaurants?city=${C1}&q=B-Rij&f=zichtbaar&sort=naam&page=2`);
    const before = page.url();
    const want = await count('restaurants', `city_id=eq.${C1}&name=ilike.*B-Rij*&is_active=eq.true`);
    await expect(page.locator('.foot span').first()).toHaveText(`51 t/m ${want} van ${want}`);
    const first = page.locator('tbody tr').first();
    const name = (await first.locator('button.place .pair b').innerText()).trim();
    await first.locator('button.place').click();
    await expect(page).toHaveURL(/\/admin\/restaurants\/[0-9a-f-]{36}\/overzicht/);
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await page.locator('button.link', { hasText: 'Restaurants' }).click();
    await expect(page).toHaveURL(before);
    await expect(filterBtn(page, 'zichtbaar')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('.foot span').first()).toHaveText(`51 t/m ${want} van ${want}`);
  });
});

/* ------------------------------------------------------------------ Ketens */

test.describe('Catalogus › Ketens (echte database)', () => {
  const CHAIN = uid(K.chain, 1);
  test.beforeEach(async () => {
    await arrange('restaurant_chains', [{ id: CHAIN, name: 'B-Keten Proef', slug: 'b-grp-keten', is_active: true }]);
    await arrange('restaurants', [rest(1, 'B-Vestiging Een'), rest(2, 'B-Vestiging Twee')]);
  });

  test('vestiging koppelen, keten controleren en koppeling ongedaan maken', async ({ page }) => {
    await page.goto('/admin/catalogus/ketens');
    const row = page.locator('tr', { hasText: 'B-Keten Proef' });
    await expect(row).toContainText('0 vestigingen');
    await row.getByTitle('Vestigingen beheren').click();
    const d = page.getByRole('dialog', { name: 'Vestigingen van B-Keten Proef' });
    await expect(d).toContainText('Nog geen vestigingen gekoppeld');
    await d.locator('div.border', { hasText: 'B-Vestiging Een' }).getByRole('button', { name: 'Koppelen' }).click();
    await expect(page.getByText('Restaurant gekoppeld aan keten')).toBeVisible();
    expect((await db<{ chain_id: string | null }>(`restaurants?id=in.(${R(1)},${R(2)})&select=chain_id&order=name`)).map((r) => r.chain_id)).toEqual([CHAIN, null]);
    await expect(d.locator('div.border', { hasText: 'B-Vestiging Een' }).getByRole('button', { name: 'Loskoppelen' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(row).toContainText('1 vestiging');
    await expect(row).not.toContainText('1 vestigingen');

    await page.reload();
    await expect(row).toContainText('1 vestiging');
    await row.getByTitle('Vestigingen beheren').click();
    await d.locator('div.border', { hasText: 'B-Vestiging Een' }).getByRole('button', { name: 'Loskoppelen' }).click();
    await expect(page.getByText('Restaurant losgekoppeld van keten')).toBeVisible();
    expect(await count('restaurants', `chain_id=eq.${CHAIN}`)).toBe(0);
    await expect(d).toContainText('Nog geen vestigingen gekoppeld');
    await page.keyboard.press('Escape');
    await expect(row).toContainText('0 vestigingen');
  });
});

/* ---------------------------------------------------------- Acties per stad */

test.describe('Restaurants › Acties per stad (echte database)', () => {
  test.beforeEach(async () => {
    await arrange('cities', [{ id: C3, name: 'B-Andere Stad', slug: 'b-grp-andere', is_active: true }]);
    await arrange('restaurants', [
      rest(1, 'B-Stadsrij Een'), rest(2, 'B-Stadsrij Twee'), rest(3, 'B-Stadsrij Drie', { is_active: false }),
      rest(4, 'B-Andere Een', { city_id: C3 }), rest(5, 'B-Andere Twee', { city_id: C3 }),
    ]);
  });

  test('precies één teststad deactiveren: annuleren, aantallen en een ongewijzigde andere stad', async ({ page }) => {
    const start = new Date().toISOString();
    await page.goto('/admin/restaurants/acties-per-stad');
    // The city list is filled on opening, before any "Laden".
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: 'B-Stad', exact: true }).click();
    await page.getByRole('button', { name: 'Laden' }).click();
    const body = page.locator('tbody');
    await expect(body.locator('tr')).toHaveCount(3);
    await expect(body).toContainText('B-Stadsrij Drie');
    await expect(body).not.toContainText('B-Andere');
    await page.locator('thead').getByRole('checkbox').click();
    await expect(page.getByText('3 geselecteerd')).toBeVisible();

    await page.getByRole('button', { name: 'Deactiveren' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Deactiveren toepassen op 3 restaurants?');
    await confirmDialog(page, false);
    expect(await count('restaurants', `city_id=eq.${C1}&is_active=eq.true`)).toBe(2);
    await expect(page.getByText('3 geselecteerd')).toBeVisible();

    await page.getByRole('button', { name: 'Deactiveren' }).click();
    await confirmDialog(page, true);
    await expect(page.getByText('3 restaurants bijgewerkt')).toBeVisible();
    expect(await count('restaurants', `city_id=eq.${C1}&is_active=eq.false`)).toBe(3);
    expect(await count('restaurants', `city_id=eq.${C3}&is_active=eq.true`)).toBe(2);
    // Same hide RPC as the Restaurants page: every hidden restaurant has a restaurants_verborgen row.
    const hidden = await db<{ id: string; reden: string }>(`restaurants_verborgen?id=in.(${R(1)},${R(2)},${R(3)},${R(4)},${R(5)})&select=id,reden&order=id`);
    expect(hidden).toEqual([1, 2, 3].map((n) => ({ id: R(n), reden: 'verborgen door admin' })));
    await expect(body.getByText('Inactief', { exact: true })).toHaveCount(3);
    await expect(body.getByText('Actief', { exact: true })).toHaveCount(0);
    const logs = await db<{ id: string; details: { count: number; field: string; value: boolean } }>(
      `admin_activity_logs?entity_name=eq.Bulk: Deactiveren&created_at=gte.${start}&select=id,details`);
    expect(logs.map((l) => l.details)).toContainEqual({ count: 3, field: 'is_active', value: false });
    await wipe('admin_activity_logs', `id=in.(${logs.map((l) => l.id).join(',')})`);
  });
});

/* ------------------------------------------------------ Datakwaliteit: volledigheid */

test.describe('Datakwaliteit › Volledigheid (echte database)', () => {
  const DISH = uid(K.dish, 1);
  test.beforeEach(async () => {
    await arrange('dishes', [{ id: DISH, name: 'B-Proefgerecht', slug: 'b-grp-proefgerecht', is_active: true }]);
    await arrange('restaurants', [
      rest(1, 'B-Compleet', { images: ['https://b-grp.example/1.webp'] }),
      rest(2, 'B-Bijna', { images: ['https://b-grp.example/2.webp'], website_url: null }),
    ]);
    await arrange('restaurant_dishes', [
      { id: uid(K.link, 1), restaurant_id: R(1), dish_id: DISH, status: 'approved_by_admin' },
      { id: uid(K.link, 2), restaurant_id: R(2), dish_id: DISH, status: 'approved_by_admin' },
    ]);
  });

  test('twee restaurants vergelijken en de score na aanvullen opnieuw berekenen', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/volledigheid');
    const complete = page.getByText('100% compleet');
    await complete.click();
    const a = page.locator('tr', { hasText: 'B-Compleet' });
    await expect(a).toContainText('100%');
    await expect(page.locator('tr', { hasText: 'B-Bijna' })).toHaveCount(0);

    // B-Bijna sits in the incomplete list (sorted by score, so page through).
    await page.getByText('Incompleet', { exact: true }).click();
    const b = page.locator('tr', { hasText: 'B-Bijna' });
    for (let i = 0; i < 30 && !(await b.count()); i++) await page.locator('button:has(svg.lucide-chevron-right)').last().click();
    await expect(b).toContainText('90%');
    await expect(b.locator('.text-\\[10px\\]')).toHaveText(['Website']);

    // Fill the website in through Restaurants › Aanvullen.
    await page.goto(`/admin/restaurants?city=${C1}&q=B-Bijna`);
    await page.locator('tr', { hasText: 'B-Bijna' }).getByRole('button', { name: /Aanvullen/ }).click();
    const d = page.getByRole('dialog', { name: 'Website aanvullen' });
    await d.getByLabel('Website').fill('https://b-grp-bijna.example');
    await d.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Website opgeslagen voor B-Bijna')).toBeVisible();
    expect((await db<{ website_url: string }>(`restaurants?id=eq.${R(2)}&select=website_url`))[0].website_url).toBe('https://b-grp-bijna.example');

    await page.goto('/admin/datakwaliteit/volledigheid');
    await page.getByRole('button', { name: 'Herberekenen' }).click();
    await complete.click();
    await expect(page.locator('tr', { hasText: 'B-Bijna' })).toContainText('100%');
    await expect(a).toContainText('100%');
  });

  test('alle restaurants worden gelezen, ook boven de 300 (Volledigheid, Gegevenscontrole, SEO, Kapotte foto’s)', async ({ page }) => {
    test.setTimeout(180_000);
    // The last row (highest id, so read last) carries a broken photo for Kapotte foto's.
    await arrange('restaurants', Array.from({ length: 320 }, (_, k) => rest(100 + k, `B-Veel ${k + 1}`, k === 319 ? { images: ['https://b-grp-kapot.invalid/laat.webp'] } : {})));
    const active = await count('restaurants', 'is_active=eq.true');
    expect(active).toBeGreaterThan(300);
    await page.goto('/admin/datakwaliteit/volledigheid');
    const tile = async (label: string) => Number((await page.locator('div.p-3', { hasText: label }).locator('p').first().innerText()).replace(/\D/g, ''));
    await expect(page.getByText('100% compleet')).toBeVisible();
    const scored = (await tile('100% compleet')) + (await tile('Incompleet'));
    // The same read loop in Gegevenscontrole (all restaurants) and SEO-problemen (active restaurants).
    const all = await count('restaurants', '');
    await page.goto('/admin/datakwaliteit/gegevenscontrole');
    const auditTotal = Number((await page.locator('div.p-3', { hasText: 'Totaal' }).locator('p').first().innerText()).replace(/\D/g, ''));
    await page.goto('/admin/datakwaliteit/seo-problemen');
    await expect(page.getByText('SEO scan uitvoeren...')).toBeHidden();
    const seoScanned = Number((await page.locator('div.p-3', { hasText: 'Gescand' }).locator('p').last().innerText()).replace(/\D/g, ''));
    test.info().annotations.push({ type: 'telling', description: `Volledigheid ${scored}/${active} zichtbaar, Gegevenscontrole ${auditTotal}/${all} totaal, SEO ${seoScanned}/${active} zichtbaar` });
    expect([scored, auditTotal, seoScanned]).toEqual([active, all, active]);
    await page.goto('/admin/datakwaliteit/kapotte-fotos');
    await page.getByRole('button', { name: 'Start scan' }).click();
    await expect(page.getByRole('button', { name: 'Start scan' })).toBeEnabled({ timeout: 150_000 });
    await expect(page.locator('tr', { hasText: 'B-Veel 320' })).toContainText('https://b-grp-kapot.invalid/laat.webp');
  });
});

/* -------------------------------------------------- Datakwaliteit: gegevenscontrole */

test.describe('Datakwaliteit › Gegevenscontrole (echte database)', () => {
  test.beforeEach(async () => {
    const bare = { address: 'B-Auditstraat 1', geo_lat: null, geo_lng: null, images: [], cuisines: [], phone: null, website_url: null, rating: 0, review_count: 0 };
    await arrange('restaurants', [rest(1, 'B-Audit Kade', bare), rest(2, 'B-Audit Kopie', bare)]);
  });

  test('afwijking herleiden tot een restaurant en na herstel opnieuw controleren', async ({ page }) => {
    const flagsOf = (name: string) => page.locator('tr', { hasText: name }).locator('span[title]');
    await page.goto('/admin/datakwaliteit/gegevenscontrole');
    const row = page.locator('tr', { hasText: 'B-Audit Kade' });
    await expect(row).toContainText('B-Stad');
    await expect(row).toContainText('B-Auditstraat 1');
    await expect(row).toContainText('Hoog risico');
    await expect(flagsOf('B-Audit Kade')).toHaveText(['Dubbel adres', 'Geen contact', 'Geen coördinaten', 'Geen foto\'s', 'Geen gerechten', 'Geen keuken', 'Geen reviews'].map((t) => new RegExp(t)));
    await expect(flagsOf('B-Audit Kade').filter({ hasText: 'Dubbel adres' })).toHaveAttribute('title', '2 restaurants op hetzelfde adres');
    await expect(flagsOf('B-Audit Kopie').filter({ hasText: 'Dubbel adres' })).toHaveCount(1);

    // The duplicate address leads to the second listing: remove it on its restaurant row.
    await page.goto(`/admin/restaurants?city=${C1}&q=B-Audit`);
    await page.getByRole('button', { name: 'Acties voor B-Audit Kopie' }).click();
    await page.getByRole('dialog', { name: 'B-Audit Kopie' }).getByRole('button', { name: 'Verwijderen' }).click();
    const del = page.getByRole('dialog', { name: 'Restaurant verwijderen' });
    await del.getByRole('button', { name: 'Verwijderen' }).click();
    await expect(page.getByText('Restaurant verwijderd')).toBeVisible();
    expect(await count('restaurants', `id=eq.${R(2)}`)).toBe(0);
    expect(await count('restaurants', `id=eq.${R(1)}`)).toBe(1);

    await page.goto('/admin/datakwaliteit/gegevenscontrole');
    await page.getByRole('button', { name: 'Opnieuw scannen' }).click();
    await expect(flagsOf('B-Audit Kade')).toHaveText(['Geen contact', 'Geen coördinaten', 'Geen foto\'s', 'Geen gerechten', 'Geen keuken', 'Geen reviews'].map((t) => new RegExp(t)));
    await expect(page.locator('tr', { hasText: 'B-Audit Kopie' })).toHaveCount(0);
  });
});

/* ------------------------------------------------ Datakwaliteit: dubbele restaurants */

test.describe('Datakwaliteit › Dubbele restaurants (echte database)', () => {
  const D = (n: number) => uid(K.dish, n);
  test.beforeEach(async () => {
    await arrange('dishes', [1, 2].map((n) => ({ id: D(n), name: `B-Dubbelgerecht ${n}`, slug: `b-grp-dubbel-${n}`, is_active: true })));
    await arrange('restaurants', [
      rest(1, 'B-Dubbel Wegwerp', { address: 'B-Dubbelweg 1', review_count: 2 }),
      rest(2, 'B-Dubbel Wegwerp', { address: 'B-Dubbelweg 2', review_count: 1 }),
      rest(3, 'B-Tweeling', { address: 'B-Tweelingweg 1' }),
      rest(4, 'B-Tweeling', { address: 'B-Tweelingweg 2' }),
    ]);
    await arrange('reviews', [
      { id: uid(K.review, 1), restaurant_id: R(1), user_id: USER(1), rating: 5, title: 'B-review 1', status: 'published' },
      { id: uid(K.review, 2), restaurant_id: R(1), user_id: USER(2), rating: 4, title: 'B-review 2', status: 'published' },
      { id: uid(K.review, 3), restaurant_id: R(2), user_id: USER(3), rating: 4, title: 'B-review 3', status: 'published' },
    ]);
    await arrange('restaurant_dishes', [
      { id: uid(K.link, 1), restaurant_id: R(1), dish_id: D(1), status: 'approved_by_admin' },
      { id: uid(K.link, 2), restaurant_id: R(2), dish_id: D(1), status: 'approved_by_admin' },
      { id: uid(K.link, 3), restaurant_id: R(2), dish_id: D(2), status: 'approved_by_admin' },
    ]);
    await arrange('favorites', [
      { id: uid(K.fav, 1), restaurant_id: R(1), user_id: USER(1) },
      { id: uid(K.fav, 2), restaurant_id: R(2), user_id: USER(1) },
      { id: uid(K.fav, 3), restaurant_id: R(2), user_id: USER(4) },
    ]);
    await arrange('menu_items', [{ id: uid(K.menu, 1), restaurant_id: R(2), name: 'B-Kaartregel', category: 'Hoofdgerecht' }]);
  });

  test('twee wegwerpvermeldingen vergelijken, eerst annuleren, dan alleen deze groep samenvoegen', async ({ page }) => {
    test.fail(true, 'Bekende fout: favorieten van de verwijderde vermelding gaan verloren (RLS op favorites)');
    const start = new Date().toISOString();
    await page.goto('/admin/datakwaliteit/dubbele-restaurants');
    const group = page.locator('div.border.rounded-lg.p-4.space-y-3').filter({ hasText: 'Dubbele naam: 2x' }).filter({ hasText: 'B-Dubbel Wegwerp' });
    await expect(group.locator('tbody tr')).toHaveCount(2);
    await expect(group.locator('tbody tr', { hasText: 'B-Dubbelweg 1' })).toContainText('2 reviews');
    await expect(group.locator('tbody tr', { hasText: 'B-Dubbelweg 2' })).toContainText('1 reviews');
    await expect(group.locator('tbody tr', { hasText: 'B-Dubbelweg 1' }).getByRole('radio')).toBeChecked();

    await group.getByRole('button', { name: 'Samenvoegen' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('1 duplica(a)t(en) wilt samenvoegen');
    await confirmDialog(page, false);
    expect(await count('restaurants', `id=in.(${R(1)},${R(2)})`)).toBe(2);
    expect(await count('reviews', `restaurant_id=eq.${R(2)}`)).toBe(1);

    await group.getByRole('button', { name: 'Samenvoegen' }).click();
    await confirmDialog(page, true);
    await expect(page.getByText('1 duplica(a)t(en) samengevoegd')).toBeVisible();
    await expect(group).toHaveCount(0);

    // The kept listing has every link; the removed one is gone.
    expect(await count('restaurants', `id=eq.${R(2)}`)).toBe(0);
    expect((await db<{ id: string }>(`reviews?restaurant_id=eq.${R(1)}&select=id&order=id`)).map((r) => r.id)).toEqual([1, 2, 3].map((n) => uid(K.review, n)));
    expect((await db<{ review_count: number }>(`restaurants?id=eq.${R(1)}&select=review_count`))[0].review_count).toBe(3);
    expect((await db<{ dish_id: string }>(`restaurant_dishes?restaurant_id=eq.${R(1)}&select=dish_id&order=dish_id`)).map((r) => r.dish_id)).toEqual([D(1), D(2)]);
    expect(await count('menu_items', `restaurant_id=eq.${R(1)}&name=eq.B-Kaartregel`)).toBe(1);
    const logs = await db<{ id: string; details: { merged_ids: string[]; type: string } }>(`admin_activity_logs?entity_id=eq.${R(1)}&action_type=eq.deduplicate&created_at=gte.${start}&select=id,details`);
    expect(logs.map((l) => l.details)).toEqual([{ merged_ids: [R(2)], type: 'name' }]);

    // Isolated: the other duplicate pair is untouched.
    expect(await count('restaurants', `id=in.(${R(3)},${R(4)})`)).toBe(2);
    await page.getByRole('button', { name: 'Opnieuw zoeken' }).click();
    await expect(page.locator('div.border.rounded-lg.p-4.space-y-3').filter({ hasText: 'B-Tweeling' }).locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('div.border.rounded-lg.p-4.space-y-3').filter({ hasText: 'B-Dubbel Wegwerp' })).toHaveCount(0);

    // Favorites: user 4 only saved the removed listing, so that favorite must move to the kept one.
    // Known fault: RLS on favorites only lets a user update their own rows, the admin update silently
    // changes nothing and the cascade on delete removes the favorite (DuplicateMerger.tsx, favorites step).
    expect((await db<{ user_id: string }>(`favorites?restaurant_id=eq.${R(1)}&select=user_id&order=user_id`)).map((r) => r.user_id)).toEqual([USER(1), USER(4)]);
  });
});

/* ------------------------------------------------- Datakwaliteit: zonder gerechten */

test.describe('Datakwaliteit › Zonder gerechten (echte database)', () => {
  const D = (n: number) => uid(K.dish, n);
  test.beforeEach(async () => {
    await arrange('dishes', [
      { id: D(1), name: 'B-Leeggerecht', slug: 'b-grp-leeg', is_active: true },
      ...[2, 3, 4, 5].map((n) => ({ id: D(n), name: `B-Menugerecht ${n}`, slug: `b-grp-menu-${n}`, is_active: true })),
      { id: D(6), name: 'B-Vijfde gerecht', slug: 'b-grp-vijfde', is_active: true },
    ]);
    await arrange('restaurants', [
      rest(1, 'B-Leeg Menu'), rest(2, 'B-Wel Menu'), rest(3, 'B-Verborgen Menu', { is_active: false }),
    ]);
    await arrange('restaurants_verborgen', [{ id: R(3), reden: 'menu ontbreekt', was_active: true }]);
    await arrange('restaurant_dishes', [
      { id: uid(K.link, 1), restaurant_id: R(2), dish_id: D(2), status: 'approved_by_admin' },
      ...[2, 3, 4, 5].map((n) => ({ id: uid(K.link, n + 1), restaurant_id: R(3), dish_id: D(n), status: 'approved_by_admin' })),
    ]);
  });

  test('restaurant zonder gerechten: gerecht toevoegen en goedkeuren verandert lijst en menustatus', async ({ page }) => {
    // The overview no longer shows a count that differs from this list.
    const overview = async () => {
      await page.goto('/admin/datakwaliteit');
      await expect(page.locator('.quality', { hasText: 'Zonder gerechten' }).locator('span').first()).toHaveText('Niet geteld');
    };
    const listed = async () => {
      await page.goto('/admin/datakwaliteit/zonder-gerechten');
      await expect(page.getByText(/restaurants hebben 0 gerechten in de database/)).toBeVisible();
      await page.getByPlaceholder('Zoek op naam of adres…').fill('B-');
    };
    const names = async () => (await page.locator('tbody tr td:first-child p:first-child').allInnerTexts()).map((t) => t.trim()).filter((t) => t.startsWith('B-')).sort();
    const expectListed = async (want: string[]) => { await listed(); await expect.poll(names).toEqual(want); };
    const addDish = async (id: string, dish: string) => {
      await page.goto(`/admin/restaurants/${id}/menu`);
      await page.getByRole('button', { name: 'Bewerken' }).click();
      const input = page.getByRole('dialog').getByPlaceholder('ossenhaas, spaghetti, nachos...');
      await input.fill(dish);
      await input.press('Enter');
      await expect(page.getByText('Gerechten bijgewerkt')).toBeVisible();
      await page.keyboard.press('Escape');
    };

    await overview();
    await expectListed(['B-Leeg Menu']); // hidden B-Verborgen Menu is not listed: it is not active
    await page.goto(`/admin/restaurants/${R(1)}/menu`);
    await expect(page.getByText('Nog geen gerechten.')).toBeVisible();

    await addDish(R(1), 'B-Leeggerecht');
    await addDish(R(3), 'B-Vijfde gerecht');
    expect((await db<{ status: string }>(`restaurant_dishes?restaurant_id=eq.${R(1)}&select=status`)).map((r) => r.status)).toEqual(['suggested']);
    await expectListed(['B-Leeg Menu']); // a suggestion is not yet a dish on the menu
    expect((await db<{ is_active: boolean }>(`restaurants?id=eq.${R(3)}&select=is_active`))[0].is_active).toBe(false);

    // Approve both suggestions in Vandaag › Gerechtsuggesties.
    await page.goto('/admin/vandaag/gerechtsuggesties');
    await page.getByPlaceholder('Zoek gerechten...').fill('B-');
    for (const dish of ['B-Leeggerecht', 'B-Vijfde gerecht']) {
      const item = page.locator('div.p-4.rounded-lg.border.bg-card', { hasText: dish });
      await item.locator('button.text-primary').click();
      await expect(item).toHaveCount(0);
    }
    await expect(page.getByText('Gerecht goedgekeurd')).toHaveCount(2);
    await expect.poll(async () => (await db<{ status: string }>(`restaurant_dishes?restaurant_id=in.(${R(1)},${R(3)})&dish_id=in.(${D(1)},${D(6)})&select=status`)).map((r) => r.status)).toEqual(['approved_by_admin', 'approved_by_admin']);
    // Fifth approved dish: the trigger makes the hidden restaurant visible again.
    expect((await db<{ is_active: boolean }>(`restaurants?id=eq.${R(3)}&select=is_active`))[0].is_active).toBe(true);
    expect(await count('restaurants_verborgen', `id=eq.${R(3)}`)).toBe(0);

    await expectListed([]);
    await page.goto(`/admin/restaurants/${R(1)}/menu`);
    await expect(page.getByText('Menu en gerechten · 1')).toBeVisible();
    await expect(page.locator('tr', { hasText: 'B-Leeggerecht' })).toBeVisible();
    await overview();
  });
});

/* ---------------------------------------------------- Datakwaliteit: menu ophalen */

test.describe('Datakwaliteit › Menu ophalen (echte database en serverfunctie)', () => {
  test.beforeEach(async () => {
    await arrange('restaurants', [
      rest(1, 'B-Kaart Leesbaar', { website_url: 'https://example.com' }),
      rest(2, 'B-Kaart Onleesbaar', { website_url: 'https://b-grp-onleesbaar.example' }),
    ]);
    await arrange('menu_scrape_runs', [1, 2].map((n) => ({
      id: uid(K.run, n), restaurant_id: R(n), status: 'failed', error_message: 'B-eerdere poging', created_at: '2026-12-01T10:00:00Z',
    })));
  });

  test('geldig en onleesbaar testmenu: resultaat, fout en handmatige vervolgactie', async ({ page }) => {
    const start = new Date().toISOString();
    await page.goto('/admin/datakwaliteit/menu-ophalen');
    const live = page.locator('div.rounded-lg.border', { hasText: 'Menu Scraper (Live)' }).last();
    await live.getByRole('combobox').click();
    await page.getByRole('option', { name: /Scrape mislukt/ }).click();
    const calls: number[] = [];
    page.on('response', (r) => { if (r.url().includes('/functions/v1/scrape-menu')) calls.push(r.status()); });
    await live.getByRole('button', { name: 'Scrape Starten' }).click();
    await expect(page.getByText(/Start scraping van 2 restaurants/)).toBeVisible();
    await expect(live.getByRole('button', { name: 'Scrape Starten' })).toBeEnabled({ timeout: 60_000 });
    await expect(live.getByText('2 fouten')).toBeVisible();
    await expect(live.getByText('0 gelukt')).toBeVisible();
    for (const n of ['B-Kaart Leesbaar', 'B-Kaart Onleesbaar']) await expect(live.locator('div.p-3.rounded-lg.border', { hasText: n })).toBeVisible();
    expect(calls).toEqual([500, 500]);
    await expect(page.getByText('Klaar! 0/2 restaurants gescraped.')).toBeVisible();

    // Each attempt is logged; no dish was added.
    const runs = await db<{ restaurant_id: string; status: string; error_message: string }>(
      `menu_scrape_runs?restaurant_id=in.(${R(1)},${R(2)})&created_at=gte.${start}&select=restaurant_id,status,error_message&order=restaurant_id`);
    expect(runs).toEqual([1, 2].map((n) => ({ restaurant_id: R(n), status: 'firecrawl_not_configured', error_message: 'Firecrawl not configured' })));
    expect(await count('restaurant_dishes', `restaurant_id=in.(${R(1)},${R(2)})`)).toBe(0);

    // Manual follow-up: both stand in Menu uploaden under "Scrape mislukt".
    await page.goto('/admin/datakwaliteit/menu-uploaden');
    await page.getByPlaceholder('Zoek restaurant op naam of adres...').fill('B-Kaart');
    await expect(page.getByRole('combobox')).toHaveText('Scrape mislukt'); // default list of this screen
    for (const n of ['B-Kaart Leesbaar', 'B-Kaart Onleesbaar']) {
      await expect(page.locator('button', { hasText: n })).toContainText('0 gerechten');
      await expect(page.locator('button', { hasText: n })).toContainText('Scrape mislukt'); // also for firecrawl_not_configured
    }
    await page.locator('button', { hasText: 'B-Kaart Onleesbaar' }).click();
    await expect(page.getByText('Klik om een foto te uploaden')).toBeVisible();
  });
});

/* --------------------------------------------------- Datakwaliteit: menu uploaden */

test.describe('Datakwaliteit › Menu uploaden (echte database en serverfunctie)', () => {
  test.beforeEach(async () => {
    await arrange('restaurants', [rest(1, 'B-Handmatig Menu')]);
    await arrange('menu_scrape_runs', [{ id: uid(K.run, 1), restaurant_id: R(1), status: 'failed', created_at: '2026-12-01T10:00:00Z' }]);
  });

  test('testfoto en pdf gaan naar de verwerking, een ongeldig bestand wordt geweigerd', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/menu-uploaden');
    await page.getByPlaceholder('Zoek restaurant op naam of adres...').fill('B-Handmatig');
    await page.locator('button', { hasText: 'B-Handmatig Menu' }).click();
    const img = page.locator('input[type=file][accept^="image/jpeg"]');
    const pdf = page.locator('input[type=file][accept="application/pdf"]');

    // Invalid: a text file as photo never reaches the server.
    let calls = 0;
    page.on('request', (r) => { if (/parse-menu-(image|pdf)/.test(r.url())) calls++; });
    await img.setInputFiles({ name: 'b-menu.txt', mimeType: 'text/plain', buffer: Buffer.from('geen afbeelding') });
    await expect(page.getByText('Alleen afbeeldingen (JPG, PNG, WebP)')).toBeVisible();
    expect(calls).toBe(0);

    // Photo: sent to parse-menu-image; without the AI key the server refuses and the screen shows it.
    const imgRes = page.waitForResponse((r) => r.url().includes('/functions/v1/parse-menu-image'));
    await img.setInputFiles({ name: 'b-menu.png', mimeType: 'image/png', buffer: PNG });
    const ir = await imgRes;
    expect(ir.status()).toBeGreaterThanOrEqual(400);
    expect(JSON.parse(ir.request().postData() ?? '{}')).toMatchObject({ restaurantId: R(1), imageBase64: expect.stringMatching(/^data:image\/png;base64,/) });
    await expect(page.getByText('Er ging iets mis')).toBeVisible();
    await expect(page.getByText('Foto verwerken mislukt')).toBeVisible();

    // PDF tab: a photo is refused, a PDF goes to parse-menu-pdf.
    await page.getByRole('button', { name: 'Opnieuw proberen' }).click();
    await page.getByRole('tab', { name: 'PDF' }).click();
    await pdf.setInputFiles({ name: 'b-menu.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByText('Alleen PDF bestanden')).toBeVisible();
    const pdfRes = page.waitForResponse((r) => r.url().includes('/functions/v1/parse-menu-pdf'));
    await pdf.setInputFiles({ name: 'b-menu.pdf', mimeType: 'application/pdf', buffer: PDF });
    const pr = await pdfRes;
    expect(pr.status()).toBeGreaterThanOrEqual(400);
    expect(JSON.parse(pr.request().postData() ?? '{}')).toMatchObject({ restaurantId: R(1), pdfBase64: expect.stringMatching(/^data:application\/pdf;base64,/) });
    await expect(page.getByText('PDF verwerken mislukt')).toBeVisible();
    expect(calls).toBe(2);
    test.info().annotations.push({ type: 'serverantwoord', description: `parse-menu-image ${ir.status()} ${await ir.text()} | parse-menu-pdf ${pr.status()} ${await pr.text()}` });

    expect(await count('restaurant_dishes', `restaurant_id=eq.${R(1)}`)).toBe(0);
  });
});

/* ------------------------------------------------------ Datakwaliteit: foto's */

test.describe('Datakwaliteit › Foto’s ophalen (echte database en opslag)', () => {
  test.beforeEach(async () => { await arrange('restaurants', [rest(1, 'B-Fotoloos', { images: [] })]); });
  test.afterEach(async () => { await wipeStorage('restaurant-images', R(1) + '/'); });

  test('toegestane testfoto beheren en de nieuwe afbeelding in het detail zien', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/fotos-ophalen');
    // Current photo source: Google photos are not fetched; only own uploads.
    await expect(page.getByText(/Google-foto's ophalen is gestopt/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Google|ophalen/i })).toHaveCount(0);
    await expect(page.locator('tr', { hasText: 'B-Fotoloos' })).toBeVisible();

    await page.goto(`/admin/restaurants/${R(1)}/gegevens`);
    await page.getByRole('button', { name: 'Foto toevoegen' }).click();
    await page.getByRole('dialog').locator('input[type=file][accept="image/*"]').setInputFiles({ name: 'b-foto.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByText('1 afbeelding(en) geoptimaliseerd en geüpload')).toBeVisible();
    const [r] = await db<{ images: string[] }>(`restaurants?id=eq.${R(1)}&select=images`);
    expect(r.images).toHaveLength(1);
    expect(r.images[0]).toMatch(new RegExp(`^${URL_}/storage/v1/object/public/restaurant-images/${R(1)}/\\d+-\\w+\\.webp$`));
    const head = await fetch(r.images[0]);
    expect(head.status).toBe(200);
    expect(head.headers.get('content-type')).toBe('image/webp');

    await page.keyboard.press('Escape');
    await page.reload();
    const path = r.images[0].split('/restaurant-images/')[1];
    await expect(page.locator(`img[src*="${path}"]`).first()).toBeVisible();

    await page.goto('/admin/datakwaliteit/fotos-ophalen');
    await expect(page.getByText(/restaurant\(s\) zonder foto's|Alle restaurants hebben foto's!/)).toBeVisible();
    await expect(page.locator('tr', { hasText: 'B-Fotoloos' })).toHaveCount(0);
  });
});

/* --------------------------------------------------- Datakwaliteit: coördinaten */

test.describe('Datakwaliteit › Coördinaten (echte serverfunctie en PDOK)', () => {
  test.beforeEach(async () => {
    await arrange('cities', [{ id: C2, name: 'Zeist', slug: 'b-grp-zeist', is_active: true }]);
    await arrange('restaurants', [
      rest(1, 'B-Geo Geldig', { city_id: C2, address: 'Slotlaan 2', postal_code: '3701 GK', geo_lat: null, geo_lng: null }),
      rest(2, 'B-Geo Onvolledig', { city_id: C2, address: 'Onbekende straat', postal_code: null, geo_lat: null, geo_lng: null }),
    ]);
  });
  const row = (page: Page, name: string) => page.locator('tr', { hasText: name });

  test('geldig adres krijgt coördinaten en blijft na vernieuwen verwerkt', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/coordinaten');
    await expect(row(page, 'B-Geo Geldig')).toContainText('Zeist');
    await expect(row(page, 'B-Geo Onvolledig')).toBeVisible();
    const res = page.waitForResponse((r) => r.url().includes('/functions/v1/geocode-restaurants'));
    await row(page, 'B-Geo Geldig').getByRole('button').click();
    expect((await res).status()).toBe(200);
    await expect(page.getByText(/B-Geo Geldig gegeocoded: 52\.082\d\d, 5\.239\d\d/)).toBeVisible();
    const [g] = await db<{ geo_lat: number; geo_lng: number }>(`restaurants?id=eq.${R(1)}&select=geo_lat,geo_lng`);
    expect(Number(g.geo_lat)).toBeCloseTo(52.0822, 3);
    expect(Number(g.geo_lng)).toBeCloseTo(5.2397, 3);
    await expect(row(page, 'B-Geo Geldig')).toHaveCount(0);

    // Repeated processing: after a refresh it stays done, the other one is still waiting.
    await page.locator('button', { hasText: 'Vernieuwen' }).click();
    await expect(row(page, 'B-Geo Onvolledig')).toBeVisible();
    await expect(row(page, 'B-Geo Geldig')).toHaveCount(0);
    expect(await count('restaurants', `id=eq.${R(2)}&geo_lat=is.null`)).toBe(1);
  });

  test('onvolledig adres valt uit, ook bij herhaalde verwerking', async ({ page }) => {
    test.fail(true, 'Bekende fout: zonder huisnummer en postcode accepteert pickPdokResult de eerste gok in de stad');
    await page.goto('/admin/datakwaliteit/coordinaten');
    for (let attempt = 1; attempt <= 2; attempt++) {
      const res = page.waitForResponse((r) => r.url().includes('/functions/v1/geocode-restaurants'));
      await row(page, 'B-Geo Onvolledig').getByRole('button').click();
      const body = await (await res).json() as { results: { status: string; lat?: number; lng?: number }[] };
      test.info().annotations.push({ type: `poging ${attempt}`, description: JSON.stringify(body.results) });
      await expect(page.getByText(/Geocoding mislukt/)).toBeVisible();
      expect(await count('restaurants', `id=eq.${R(2)}&geo_lat=is.null`)).toBe(1);
      await page.locator('button', { hasText: 'Vernieuwen' }).click();
      await expect(row(page, 'B-Geo Onvolledig')).toBeVisible();
    }
  });
});

/* ---------------------------------------------- Datakwaliteit: reserveringslinks */

test.describe('Datakwaliteit › Reserveringslinks (echte serverfunctie)', () => {
  // Public echo pages (postman-echo) serve a text/html body containing the given link, as a restaurant site would.
  const site = (link: string) => 'https://postman-echo.com/response-headers?Content-Type=text/html&b=' + encodeURIComponent(link);
  const LINKS = {
    zenchef: 'https://widget.zenchef.com/reservation/375166',
    thefork: 'https://www.thefork.nl/restaurant/b-grp-r2',
    opentable: 'https://www.opentable.nl/r/b-grp-r3',
    onbekend: 'https://www.reserveer-onbekend.nl/b-grp-r4',
  };
  test.beforeEach(async () => {
    const old = (n: number) => ({ reservation_url: null, zenchef_id: null, accepts_reservations: false, updated_at: `2000-01-0${n}T00:00:00Z` });
    await arrange('restaurants', [
      rest(1, 'B-Res Zenchef', { ...old(1), website_url: site(LINKS.zenchef) }),
      rest(2, 'B-Res TheFork', { ...old(2), website_url: site(LINKS.thefork) }),
      rest(3, 'B-Res OpenTable', { ...old(3), website_url: site(LINKS.opentable) }),
      rest(4, 'B-Res Onbekend', { ...old(4), website_url: site(LINKS.onbekend) }),
    ]);
  });

  test('drie aanbieders herkend, onbekende bron bewaart geen link', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/reserveringslinks');
    const res = page.waitForResponse((r) => r.url().includes('/functions/v1/detect-reservation-links'), { timeout: 85_000 });
    await page.getByRole('button', { name: 'Eén batch (25)' }).click();
    const body = await (await res).json() as { results: { id: string; status: string; provider?: string }[] };
    const mine = Object.fromEntries(body.results.filter((r) => r.id.startsWith('00000051')).map((r) => [r.id, [r.status, r.provider ?? null]]));
    expect(mine).toEqual({
      [R(1)]: ['found', 'zenchef'], [R(2)]: ['found', 'thefork'], [R(3)]: ['found', 'opentable'], [R(4)]: ['no_provider', null],
    });
    await expect(page.getByText('Batch verwerkt')).toBeVisible();
    for (const [n, p] of [['B-Res Zenchef', 'zenchef'], ['B-Res TheFork', 'thefork'], ['B-Res OpenTable', 'opentable']]) {
      await expect(page.locator('div.rounded.border', { hasText: n })).toContainText(p);
    }
    await expect(page.locator('div.rounded.border', { hasText: 'B-Res Onbekend' })).toHaveCount(0);

    const rows = await db<{ id: string; reservation_url: string | null; zenchef_id: string | null; accepts_reservations: boolean }>(
      `restaurants?id=in.(${[1, 2, 3, 4].map(R).join(',')})&select=id,reservation_url,zenchef_id,accepts_reservations&order=id`);
    expect(rows).toEqual([
      { id: R(1), reservation_url: LINKS.zenchef, zenchef_id: '375166', accepts_reservations: true },
      { id: R(2), reservation_url: LINKS.thefork, zenchef_id: null, accepts_reservations: true },
      { id: R(3), reservation_url: LINKS.opentable, zenchef_id: null, accepts_reservations: true },
      { id: R(4), reservation_url: null, zenchef_id: null, accepts_reservations: false },
    ]);
  });
});

/* Pauzeer: the full scan stops after the running batch. Fixture websites are .example hosts, the server only
   writes on a found provider, so a batch that also reaches fixtures leaves them unchanged. */
test.describe('Datakwaliteit › Reserveringslinks › Pauzeer (echte serverfunctie)', () => {
  test.beforeEach(async () => {
    await arrange('restaurants', [rest(1, 'B-Res Pauze', {
      reservation_url: null, zenchef_id: null, accepts_reservations: false, updated_at: '2000-01-01T00:00:00Z',
      website_url: 'https://postman-echo.com/response-headers?Content-Type=text/html&b=' + encodeURIComponent('https://www.thefork.nl/restaurant/b-grp-pauze'),
    })]);
  });

  test('Pauzeer stopt de volledige scan na de lopende batch', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/admin/datakwaliteit/reserveringslinks');
    let calls = 0;
    page.on('request', (r) => { if (r.url().includes('/functions/v1/detect-reservation-links')) calls++; });
    await page.getByRole('button', { name: 'Scan alle restaurants' }).click();
    await page.getByRole('button', { name: 'Pauzeer' }).click();
    await expect(page.getByText('Detectie voltooid')).toBeVisible({ timeout: 150_000 });
    await expect(page.getByRole('button', { name: 'Scan alle restaurants' })).toBeEnabled();
    await page.waitForTimeout(3000);
    expect(calls).toBe(1);
    expect((await db<{ reservation_url: string }>(`restaurants?id=eq.${R(1)}&select=reservation_url`))[0].reservation_url).toBe('https://www.thefork.nl/restaurant/b-grp-pauze');
  });
});

/* ------------------------------------------------ Datakwaliteit: AI-classificatie */

test.describe('Datakwaliteit › AI-classificatie (echte serverfunctie)', () => {
  const approved = { cuisines: ['Italiaans'], ambience_tags: ['Gezellig'], concepts: ['Eetcafé'], meal_types: ['dinner'], experiences: ['Date night'], tag_source: 'admin' };
  test.beforeEach(async () => {
    await arrange('restaurants', [rest(1, 'B-Label Leeg', { cuisines: [], ambience_tags: [] })]);
    await arrange('restaurants', [rest(2, 'B-Label Goedgekeurd', approved)]);
  });

  test('mislukte classificatie meldt de fout en laat bestaande labels intact', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/ai-classificatie');
    const res = page.waitForResponse((r) => r.url().includes('/functions/v1/classify-restaurants'));
    await page.getByRole('button', { name: '1 Batch (25)' }).click();
    const r = await res;
    expect(r.status()).toBe(500);
    expect(await r.json()).toEqual({ error: 'GEMINI_API_KEY or LOVABLE_API_KEY not configured' });
    await expect(page.locator('[data-sonner-toast][data-type="error"]')).toBeVisible();
    await expect(page.getByRole('button', { name: '1 Batch (25)' })).toBeEnabled();

    const [leeg] = await db<{ cuisines: string[]; ambience_tags: string[] }>(`restaurants?id=eq.${R(1)}&select=cuisines,ambience_tags`);
    expect(leeg).toEqual({ cuisines: [], ambience_tags: [] });
    const [kept] = await db(`restaurants?id=eq.${R(2)}&select=cuisines,ambience_tags,concepts,meal_types,experiences,tag_source`);
    expect(kept).toEqual(approved);
  });
});

/* ---------------------------------------------------- Datakwaliteit: dode links */

test.describe('Datakwaliteit › Dode links (echte database)', () => {
  test.beforeEach(async () => {
    await arrange('restaurants', [
      rest(1, 'B-Link Werkt', { website_url: 'https://example.com', website_status: 'ok', website_status_code: 200, website_checked_at: new Date().toISOString() }),
      rest(2, 'B-Link Defect', { website_url: 'https://b-grp-defect.invalid', website_status: 'broken', website_status_code: null, website_checked_at: new Date().toISOString() }),
    ]);
  });

  test('defecte link staat in de lijst, herstel via leegmaken en aanvullen haalt hem eruit', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/dode-links');
    const dead = page.locator('tr', { hasText: 'B-Link Defect' });
    await expect(dead).toContainText('broken');
    await expect(dead).toContainText('https://b-grp-defect.invalid');
    await expect(page.locator('tr', { hasText: 'B-Link Werkt' })).toHaveCount(0);

    page.once('dialog', (d) => d.accept());
    await dead.getByRole('button').last().click();
    await expect(page.getByText('Website-URL verwijderd')).toBeVisible();
    await expect(dead).toHaveCount(0);
    const [r2] = await db<{ website_url: string | null; website_status: string | null }>(`restaurants?id=eq.${R(2)}&select=website_url,website_status`);
    expect(r2).toEqual({ website_url: null, website_status: null });

    await page.goto(`/admin/restaurants?city=${C1}&q=B-Link`);
    await page.locator('tr', { hasText: 'B-Link Defect' }).getByRole('button', { name: /Aanvullen/ }).click();
    const d = page.getByRole('dialog', { name: 'Website aanvullen' });
    await d.getByLabel('Website').fill('https://example.org');
    await d.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Website opgeslagen voor B-Link Defect')).toBeVisible();
    await expect(page.locator('tr', { hasText: 'B-Link Defect' })).toContainText('Aanwezig');
  });

  // The server function itself picks the oldest unchecked restaurants (never-checked first, no per-restaurant
  // option), so a batch also rechecks the read-only fixtures. Only run it in a solo run with a fresh reset.
  test('nieuwe controle met werkende en defecte link en opnieuw na herstel', async ({ page }) => {
    test.skip(process.env.ECHT_NO_RESET === '1', 'Raakt vaste testgegevens: alleen in een eigen run met reset');
    await arrange('restaurants', { website_checked_at: null, website_status: null, website_status_code: null }, 'PATCH', `id=in.(${R(1)},${R(2)})`);
    await page.goto('/admin/datakwaliteit/dode-links');
    await page.getByLabel('Batch (1-100)').fill('100');
    const res = page.waitForResponse((r) => r.url().includes('/functions/v1/link-health-checker'), { timeout: 85_000 });
    await page.getByRole('button', { name: 'Eén batch' }).click();
    expect((await res).status()).toBe(200);
    const rows = await db<{ id: string; website_status: string; website_status_code: number | null }>(`restaurants?id=in.(${R(1)},${R(2)})&select=id,website_status,website_status_code&order=id`);
    expect(rows).toEqual([{ id: R(1), website_status: 'ok', website_status_code: 200 }, { id: R(2), website_status: 'broken', website_status_code: null }]);
    await expect(page.locator('tr', { hasText: 'B-Link Defect' })).toContainText('broken');
  });
});

/* ------------------------------------------------- Datakwaliteit: kapotte foto's */

test.describe('Datakwaliteit › Kapotte foto’s (echte database en opslag)', () => {
  const BROKEN = 'https://b-grp-kapot.invalid/foto.webp';
  test.beforeEach(async () => { await arrange('restaurants', [rest(1, 'B-Kapotte Foto', { images: [BROKEN] })]); });
  test.afterEach(async () => { await wipeStorage('restaurant-images', R(1) + '/'); });

  test('defecte foto signaleren, vervangen en de melding verdwijnt', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/admin/datakwaliteit/kapotte-fotos');
    await page.getByRole('button', { name: 'Start scan' }).click();
    await expect(page.getByRole('button', { name: 'Start scan' })).toBeEnabled({ timeout: 150_000 });
    const hit = page.locator('tr', { hasText: 'B-Kapotte Foto' });
    await expect(hit).toContainText(BROKEN);

    // Replace: remove the broken photo here, upload a working one on the restaurant.
    await hit.getByRole('button').last().click();
    await expect(page.getByText('Afbeelding verwijderd')).toBeVisible();
    expect((await db<{ images: string[] }>(`restaurants?id=eq.${R(1)}&select=images`))[0].images).toEqual([]);
    await page.goto(`/admin/restaurants/${R(1)}/gegevens`);
    await page.getByRole('button', { name: 'Foto toevoegen' }).click();
    await page.getByRole('dialog').locator('input[type=file][accept="image/*"]').setInputFiles({ name: 'b-vervang.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByText('1 afbeelding(en) geoptimaliseerd en geüpload')).toBeVisible();
    const [r] = await db<{ images: string[] }>(`restaurants?id=eq.${R(1)}&select=images`);
    expect(r.images).toHaveLength(1);
    expect(r.images[0]).toContain(`/restaurant-images/${R(1)}/`);

    await page.goto('/admin/datakwaliteit/kapotte-fotos');
    await page.getByRole('button', { name: 'Start scan' }).click();
    await expect(page.getByRole('button', { name: 'Start scan' })).toBeEnabled({ timeout: 150_000 });
    await expect(page.locator('tr', { hasText: 'B-Kapotte Foto' })).toHaveCount(0);
  });
});

/* ------------------------------------------------- Datakwaliteit: SEO-problemen */

test.describe('Datakwaliteit › SEO-problemen (echte database)', () => {
  const LONG = 'B-SEO proefpagina met een veel te lange titel voor de zoekresultaten'; // 68 tekens
  test.beforeEach(async () => {
    await arrange('seo_landing_pages', [{
      id: uid(K.seo, 1), slug: 'b-grp-seo-pagina', city_id: C1, page_kind: 'dish', meta_title: LONG,
      meta_description: 'B-beschrijving van de proefpagina.', h1_title: 'B-SEO Proefpagina', is_active: true,
    }]);
    await arrange('restaurants', [rest(1, 'B-SEO Zonder Slug', { slug: '' })]);
  });

  test('melding leidt naar de pagina; na herstel is de melding weg', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/seo-problemen');
    const issue = page.locator('tr', { hasText: 'B-SEO Proefpagina' });
    await expect(issue).toContainText(`Meta title te lang (${LONG.length} tekens, max 60)`);
    await expect(issue).toContainText('b-grp-seo-pagina');
    // A restaurant finding opens that restaurant.
    const noSlug = page.locator('tr', { hasText: 'B-SEO Zonder Slug' });
    await expect(noSlug).toContainText('Ontbrekende slug');
    await noSlug.getByRole('link', { name: 'B-SEO Zonder Slug' }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/restaurants/${R(1)}`));
    await expect(page.getByRole('heading', { name: 'B-SEO Zonder Slug' })).toBeVisible();

    // The landing page finding opens Catalogus › SEO-pagina's; shorten the title there.
    await page.goto('/admin/datakwaliteit/seo-problemen');
    await page.locator('tr', { hasText: 'B-SEO Proefpagina' }).getByRole('link', { name: 'B-SEO Proefpagina' }).click();
    await expect(page).toHaveURL(/\/admin\/catalogus\/seo-paginas$/);
    await page.getByPlaceholder('Zoek op slug, titel, gerecht of stad...').fill('b-grp-seo');
    await page.locator('tr', { hasText: 'b-grp-seo-pagina' }).getByTitle('Bewerken').click();
    const d = page.getByRole('dialog');
    const title = d.getByText('Meta Title (max 60 karakters)', { exact: true }).locator('xpath=following-sibling::input');
    await expect(title).toHaveValue(LONG);
    await title.fill('B-SEO proefpagina met een korte titel');
    await d.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Pagina opgeslagen')).toBeVisible();
    expect((await db<{ meta_title: string }>(`seo_landing_pages?id=eq.${uid(K.seo, 1)}&select=meta_title`))[0].meta_title).toBe('B-SEO proefpagina met een korte titel');

    await page.goto('/admin/datakwaliteit/seo-problemen');
    await page.getByRole('button', { name: 'Opnieuw scannen' }).click();
    await expect(page.getByText('SEO scan uitvoeren...')).toBeHidden();
    await expect(page.locator('tr', { hasText: 'B-SEO Proefpagina' })).toHaveCount(0);
  });
});
