// Proofs for Berichten, Catalogus (SEO, Collecties) and Omzet against the isolated test project. Group C runs
// in parallel with other groups: every row here is our own (uid kinds 0x60 to 0x6f, names starting with "C-"),
// fixtures are only read. Send buttons are clicked only when every recipient is an own @test.example address.
import { test, expect, type Page, type Response } from '@playwright/test';
import { db, count, arrange, rpc } from './echt';
import { uid } from './mock-supabase.mjs';

const URL_ = process.env.TEST_SUPABASE_URL!;
const KEY = process.env.TEST_SUPABASE_SERVICE_KEY!;
if (URL_.includes('uktafmxojymsojqewzuy')) throw new Error('Weigering: productie');
const H = { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' };

/** Remove this group's rows (service role, cleanup only). */
async function wipe(table: string, filter: string) {
  const res = await fetch(`${URL_}/rest/v1/${table}?${filter}`, { method: 'DELETE', headers: H });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
}

const K = { user: 0x60, city: 0x61, rest: 0x62, reply: 0x63, msg: 0x64, order: 0x65, spot: 0x66, nl: 0x67, notif: 0x68, legacy: 0x69, coll: 0x6a, dish: 0x6b };
const ids = (kind: number, n: number) => Array.from({ length: n }, (_, i) => uid(kind, i + 1));
const U = ids(K.user, 3);
const CITY = uid(K.city, 1);
const CITY_NAME = 'C-Proefstad';
const R = ids(K.rest, 8);
const NAMES = ['C-Testbistro Een', 'C-Testbistro Twee', 'C-Testbistro Drie', 'C-Testbistro Vier', 'C-Testbistro Vijf', 'C-Testbistro Zes', 'C-Testbistro Zeven', 'C-Testbistro Acht'];
const DISH = uid(K.dish, 1);
const DISH2 = uid(K.dish, 2);
const PAGE_SLUG = 'c-proefgerecht-c-proefstad';
const MINE = `restaurant_id=in.(${R.join(',')})`;
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

/** Owners with own test mailboxes, created through the auth admin API (arrange only). */
async function ensureUsers() {
  for (const [i, id] of U.entries()) {
    const res = await fetch(`${URL_}/auth/v1/admin/users`, {
      method: 'POST', headers: H,
      body: JSON.stringify({ id, email: `c-eigenaar-${i + 1}@test.example`, password: crypto.randomUUID(), email_confirm: true, user_metadata: { name: `C-Eigenaar ${i + 1}` } }),
    });
    if (!res.ok && res.status !== 422) throw new Error(`gebruiker ${i + 1}: ${res.status} ${await res.text()}`);
  }
}

let settingsCreated = false;
let settingsBefore: Record<string, unknown> | null = null;

async function cleanTestRows() {
  const editions = await db<{ id: string }>('newsletter_editions?select=id&title=like.C-Proef*');
  if (editions.length) await wipe('email_campaigns', `edition_id=in.(${editions.map((e) => e.id).join(',')})`);
  await wipe('email_campaigns', 'title=like.*C-Proef*');
  await wipe('newsletter_placements', MINE);
  await wipe('newsletter_editions', 'title=like.C-Proef*');
  await wipe('newsletter_subscribers', 'email=like.c-*@test.example');
  await wipe('outreach_replies', `id=in.(${ids(K.reply, 5).join(',')})`);
  await wipe('outreach_messages', MINE);
  await wipe('restaurant_optout_requests', MINE);
  await wipe('restaurant_contacts', MINE);
  for (const t of ['package_orders', 'spotlight_bookings', 'notification_queue', 'presale_targets', 'featured_subscriptions', 'sponsored_purchases', 'restaurant_dishes']) await wipe(t, MINE);
  await wipe('collections', 'slug=like.c-proef*');
  await wipe('featured_slots', `city_id=eq.${CITY}`);
  await wipe('sponsored_products', `city_id=eq.${CITY}`);
  await wipe('seo_landing_pages', 'slug=like.c-proef*');
  await wipe('landing_page_counts', 'page_slug=like.c-proef*');
  await wipe('uitgelicht_dishes', 'dish_slug=like.c-proef*');
}

async function baseRows() {
  await ensureUsers();
  await arrange('cities', { id: CITY, name: CITY_NAME, slug: 'c-proefstad', is_active: true });
  const rows = R.map((id, i) => ({
    id, name: NAMES[i], slug: `c-testbistro-${i + 1}`, city_id: CITY, address: `Proefstraat ${i + 1}`,
    is_active: true, website_url: i === 3 ? null : `https://c-testbistro-${i + 1}.example`,
    reservation_url: i === 1 ? 'https://reserveren.example/c-2' : null, reservation_reminder_sent_at: null,
    claimed_by_owner_id: [U[0], U[1], null, U[2], null, null, null, null][i],
    claim_status: [0, 1, 3].includes(i) ? 'verified_owner' : 'unclaimed', cuisines: ['C-proefkeuken'],
  }));
  await arrange('restaurants', rows);
  await arrange('dishes', [
    { id: DISH, name: 'C-Proefgerecht', slug: 'c-proefgerecht', is_active: true },
    { id: DISH2, name: 'C-Proefgerecht Twee', slug: 'c-proefgerecht-twee', is_active: true },
  ]);
  const [s] = await db('outreach_settings?select=*&id=eq.true');
  if (s) settingsBefore = settingsBefore ?? s;
  else { await arrange('outreach_settings', { id: true }); settingsCreated = true; }
}

test.beforeAll(async () => { await baseRows(); await cleanTestRows(); });
test.beforeEach(async () => { await baseRows(); });
test.afterEach(async () => { await cleanTestRows(); });
test.afterAll(async () => {
  await cleanTestRows();
  if (settingsCreated) await wipe('outreach_settings', 'id=eq.true');
  else if (settingsBefore) await arrange('outreach_settings', settingsBefore, 'PATCH', 'id=eq.true');
  await wipe('restaurants', `id=in.(${R.join(',')})`);
  await wipe('restaurants', 'name=like.C-*');
  await wipe('dishes', 'slug=like.c-proef*');
  await wipe('cities', `id=eq.${CITY}`);
  for (const id of U) await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: H });
});

/** The number in the open Vandaag queue's title. */
const queueTitle = async (page: Page) => Number((await page.locator('.queue .boxhead .number').innerText()).replace(/\D/g, ''));
/** Confirm through the in-app dialog. */
async function confirmDialog(page: Page, label: string) {
  await page.getByRole('alertdialog').getByRole('button', { name: label }).click();
}
const fnResponse = (page: Page, name: string, extra = '') => page.waitForResponse((r: Response) => r.url().includes(`/functions/v1/${name}${extra}`) && r.request().method() === 'POST');

/* -------------------------------------------------------------- Eigenaren benaderen */

const TODO_FILTER = 'or=(status.eq.te_beoordelen,and(status.neq.automatisch,actie_afgerond_op.is.null,categorie.in.(wil_claimen,menu_aangeleverd,vraag,terugbellen,niet_geinteresseerd,afmelden,gegevens_onjuist,verwijderen,verkeerde_persoon,klacht)))';

test.describe('Eigenaren benaderen (echte database)', () => {
  test('postvak: afmelding afhandelen zet contact op afgemeld, sluit het antwoord en verlaagt Vandaag', async ({ page }) => {
    await arrange('restaurant_contacts', { restaurant_id: R[2], email: 'c-drie@test.example', rechtsvorm: 'bv', bron: 'proef' });
    await arrange('outreach_replies', {
      id: uid(K.reply, 1), restaurant_id: R[2], from_email: 'c-drie@test.example', from_name: 'C-Drie', subject: 'C-proef: graag afmelden',
      body_text: 'Wij willen geen mail meer.', categorie: 'afmelden', prioriteit: 'normaal', samenvatting: 'C-proef afmelding', status: 'te_beoordelen',
      concept_antwoord: 'Bedankt, we sturen je geen mail meer.', received_at: new Date().toISOString(),
    });
    const [before] = await db<{ mail_status: string; segment: string }>(`outreach_targets?select=mail_status,segment&restaurant_id=eq.${R[2]}`);
    expect(before).toEqual({ mail_status: 'mailbaar', segment: 'zichtbaar' });

    await page.goto('/admin/vandaag/antwoorden');
    await expect(page.locator('.queue .boxhead .number')).toBeVisible();
    const todoBefore = await queueTitle(page);
    expect(todoBefore).toBe(await count('outreach_replies', TODO_FILTER));

    await page.goto('/admin/berichten/postvak');
    const card = page.locator('div.space-y-3.pt-5', { hasText: 'C-proef afmelding' });
    await expect(card).toContainText('C-Testbistro Drie');
    await expect(card).toContainText('Afmelden');
    await card.getByRole('button', { name: 'Geen mail meer' }).first().click();
    await confirmDialog(page, 'Geen mail meer');
    await expect(page.getByText('Afgemeld, actie afgerond')).toBeVisible();
    const [contact] = await db<{ afgemeld_op: string | null }>(`restaurant_contacts?select=afgemeld_op&restaurant_id=eq.${R[2]}`);
    expect(contact.afgemeld_op).toMatch(/^\d{4}-/);
    const [mid] = await db<{ status: string; actie_afgerond_op: string | null }>(`outreach_replies?select=status,actie_afgerond_op&id=eq.${uid(K.reply, 1)}`);
    expect(mid.status).toBe('te_beoordelen');
    expect(mid.actie_afgerond_op).toMatch(/^\d{4}-/);

    await card.getByRole('button', { name: 'Afgehandeld zonder antwoord' }).click();
    await expect(page.locator('div.space-y-3.pt-5', { hasText: 'C-proef afmelding' })).toHaveCount(0);
    const [after] = await db<{ status: string }>(`outreach_replies?select=status&id=eq.${uid(K.reply, 1)}`);
    expect(after.status).toBe('afgehandeld');
    const [target] = await db<{ mail_status: string }>(`outreach_targets?select=mail_status&restaurant_id=eq.${R[2]}`);
    expect(target.mail_status).toBe('afgemeld');

    // Doelgroepen: the segment card counts the restaurant as afgemeld, same as the database view.
    await page.reload();
    await expect(page.getByRole('button', { name: /Database downloaden \(CSV, \d/ })).toBeVisible({ timeout: 60_000 });
    await page.getByRole('tab', { name: 'Segmenten' }).click();
    const zichtbaar = page.locator('div.rounded-lg', { has: page.getByText('Online en zichtbaar', { exact: true }) });
    const afgemeld = Number((await zichtbaar.locator('div.flex', { hasText: 'Afgemeld' }).locator('span.font-semibold').innerText()));
    expect(afgemeld).toBe(await count('outreach_targets', 'segment=eq.zichtbaar&mail_status=eq.afgemeld'));

    await page.goto('/admin/vandaag/antwoorden');
    await expect(page.locator('.queue .boxhead .number')).toHaveText(String(todoBefore - 1));
    expect(await count('outreach_replies', TODO_FILTER)).toBe(todoBefore - 1);
  });

  test('opvolging, instellingen en mailvoorbeeld: herinnering volgt de opgeslagen interval, testmail stopt bij de mailgrens', async ({ page }) => {
    await arrange('outreach_settings', { reminder_interval_days: 14, reminder_max: 3 }, 'PATCH', 'id=eq.true');
    await arrange('restaurant_contacts', [
      { restaurant_id: R[5], email: 'c-zes@test.example', rechtsvorm: 'bv', bron: 'proef', laatst_gemaild_op: day(-20), mail_golf: 1 },
      { restaurant_id: R[6], email: 'c-zeven@test.example', rechtsvorm: 'bv', bron: 'proef', laatst_gemaild_op: day(-2), mail_golf: 1 },
    ]);
    await arrange('outreach_messages', [
      { id: uid(K.msg, 1), restaurant_id: R[5], wave: 1, segment: 'zichtbaar', to_email: 'c-zes@test.example', subject: 'C-proef golf', status: 'sent', sent_at: day(-20), created_at: day(-20) },
      { id: uid(K.msg, 2), restaurant_id: R[6], wave: 1, segment: 'zichtbaar', to_email: 'c-zeven@test.example', subject: 'C-proef golf', status: 'sent', sent_at: day(-2), created_at: day(-2) },
    ]);
    const follow = async () => (await rpc<{ restaurant_id: string; opvolg_status: string }[]>('admin_claim_followup'))
      .filter((r) => [R[5], R[6]].includes(r.restaurant_id)).sort((a, b) => a.restaurant_id.localeCompare(b.restaurant_id)).map((r) => r.opvolg_status);
    expect(await follow()).toEqual(['herinnering_klaar', 'wacht']);

    await page.goto('/admin/berichten/eigenaren-benaderen');
    await page.getByRole('tab', { name: 'Opvolging' }).click();
    await page.locator('#f-zoek').fill('C-Testbistro');
    const zes = page.locator('tr', { hasText: 'C-Testbistro Zes' });
    const zeven = page.locator('tr', { hasText: 'C-Testbistro Zeven' });
    await expect(zes).toContainText('Herinnering klaar');
    await expect(zes).toContainText('1 + 0 herinnering(en)');
    await expect(zeven).toContainText('Wacht op volgende herinnering');

    // Opslaan van een langere interval: de herinnering van Zes is nog niet aan de beurt.
    await page.locator('#f-days').fill('30');
    await page.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Herinneringen opgeslagen')).toBeVisible();
    const [s] = await db<{ reminder_interval_days: number }>('outreach_settings?select=reminder_interval_days&id=eq.true');
    expect(s.reminder_interval_days).toBe(30);
    await expect(zes).toContainText('Wacht op volgende herinnering');
    expect(await follow()).toEqual(['wacht', 'wacht']);

    // Voorbeeld van de herinnering en een testmail naar een eigen testadres: de server stopt bij de ontbrekende mailsleutel.
    await zeven.getByRole('button', { name: 'Voorbeeld' }).click();
    const dialog = page.getByRole('dialog', { name: /Voorbeeld herinnering: C-Testbistro Zeven/ });
    await expect(dialog).toContainText('Aan: c-zeven@test.example');
    await dialog.locator('#f-test').fill('c-test@test.example');
    const testRes = fnResponse(page, 'outreach-send-reminders');
    await dialog.getByRole('button', { name: 'Testmail sturen' }).click();
    const r = await testRes;
    expect(r.status()).toBe(500);
    expect((await r.json()).error).toContain('RESEND_API_KEY');
    await page.keyboard.press('Escape');

    await page.getByRole('tab', { name: 'Mail en instellingen' }).click();

    // Mailvoorbeeld voor een doelgroeprestaurant en testmail naar het eigen beheeradres.
    await page.getByLabel('Zoek een restaurant').fill('C-Testbistro Zes');
    const prev = fnResponse(page, 'outreach-send-wave');
    await page.getByRole('button', { name: /C-Testbistro Zes/ }).click();
    expect((await prev).status()).toBe(200);
    await expect(page.getByText('c-zes@test.example')).toBeVisible();
    const mine = fnResponse(page, 'outreach-send-wave');
    await page.getByRole('button', { name: 'Stuur testmail naar mij' }).click();
    const m = await mine;
    expect(m.status()).toBe(500);
    expect(JSON.parse(m.request().postData() ?? '{}').test_email).toBe('beheer@test.example');
    expect(await count('outreach_messages', `${MINE}&status=neq.sent`)).toBe(0);
  });

  test('instellingen: batchgrootte opslaan na het wijzigen van herinneringen houdt beide wijzigingen', async ({ page }) => {
    await arrange('outreach_settings', { reminder_interval_days: 14, reminder_max: 3 }, 'PATCH', 'id=eq.true');
    await page.goto('/admin/berichten/eigenaren-benaderen');
    await page.getByRole('tab', { name: 'Opvolging' }).click();
    await page.locator('#f-days').fill('30');
    await page.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Herinneringen opgeslagen')).toBeVisible();
    expect((await db<{ reminder_interval_days: number }>('outreach_settings?select=reminder_interval_days&id=eq.true'))[0].reminder_interval_days).toBe(30);

    await page.getByRole('tab', { name: 'Mail en instellingen' }).click();
    const [orig] = await db<{ batch_size: number }>('outreach_settings?select=batch_size&id=eq.true');
    const next = orig.batch_size === 37 ? 38 : 37;
    await page.locator('#o-batch').fill(String(next));
    await page.locator('div', { has: page.locator('#o-batch') }).getByRole('button', { name: 'Opslaan' }).last().click();
    await expect(page.getByText('Instellingen opgeslagen')).toBeVisible();
    await page.reload();
    await page.getByRole('tab', { name: 'Mail en instellingen' }).click();
    await expect(page.locator('#o-batch')).toHaveValue(String(next));
    const [saved] = await db<{ batch_size: number; reminder_interval_days: number }>('outreach_settings?select=batch_size,reminder_interval_days&id=eq.true');
    expect(saved).toEqual({ batch_size: next, reminder_interval_days: 30 });
  });
});

/* ---------------------------------------------------------------------- Vrije mail */

test.describe('Vrije mail (echte serverfunctie)', () => {
  test('ontvangers bekijken en testmail stoppen bij de ontbrekende mailsleutel, er wordt niets bewaard', async ({ page }) => {
    await page.goto('/admin/berichten/vrije-mail');
    await page.getByText(CITY_NAME, { exact: true }).click();
    const preview = fnResponse(page, 'send-restaurant-bulk-email');
    await page.getByRole('button', { name: 'Bekijk aantal ontvangers' }).click();
    const p = await preview;
    expect(JSON.parse(p.request().postData() ?? '{}').filters.city_ids).toEqual([CITY]);
    expect(p.status()).toBe(500);
    expect((await p.json()).error).toContain('RESEND_API_KEY');
    await page.getByPlaceholder('Bijv. Nieuwe Dishloopr functies voor jouw restaurant').fill('C-proef vrije mail');
    await page.getByPlaceholder('<h1>Hallo</h1><p>...</p>').fill('<p>C-proef</p>');
    await page.getByPlaceholder('jij@dishloopr.com').fill('c-test@test.example');
    const test1 = fnResponse(page, 'send-restaurant-bulk-email');
    await page.getByRole('button', { name: 'Stuur test' }).click();
    expect((await test1).status()).toBe(500);
    await expect(page.getByRole('button', { name: 'Verstuur bulk e-mail' })).toBeDisabled();
  });
});

/* ---------------------------------------------------------------------- Nieuwsbrief */

test.describe('Nieuwsbrief (echte database)', () => {
  test('proefeditie met plaatsing: opslag, voorvertoning en proefverzending naar alleen de eigen stadslezer', async ({ page }) => {
    // The city edition list comes from homepage_cities(): one page with at least 6 restaurants makes our city selectable.
    await arrange('seo_landing_pages', { id: uid(K.dish, 10), slug: PAGE_SLUG, dish_id: DISH, city_id: CITY, meta_title: 'C', meta_description: 'C', h1_title: 'C-Proefpagina', is_active: true });
    await arrange('landing_page_counts', { page_slug: PAGE_SLUG, restaurant_count: 6 });
    await arrange('newsletter_subscribers', { id: uid(K.nl, 1), email: 'c-lezer@test.example', is_active: true, city_id: CITY });
    await arrange('newsletter_placements', { id: uid(K.nl, 2), restaurant_id: R[0], title: 'C-Proefplaatsing', description: 'Proefactie', promo_type: 'actie', status: 'paid', price_paid: 15 });
    const tuesday = new Date(); tuesday.setDate(tuesday.getDate() + ((9 - tuesday.getDay()) % 7 || 7));
    const date = tuesday.toISOString().slice(0, 10);

    await page.goto('/admin/berichten/nieuwsbrief');
    await page.getByRole('tab', { name: 'Edities' }).click();
    await page.getByPlaceholder("Titel (bijv. 'Week 12 - Lente Special')").fill('C-Proefeditie');
    await page.getByPlaceholder('Intro tekst (optioneel)').fill('C-proef intro');
    await page.getByLabel('Stad van de editie').selectOption({ label: CITY_NAME });
    await page.getByLabel('Datum van de editie (dinsdag)').fill(date);
    await page.getByRole('button', { name: 'Aanmaken' }).click();
    await expect(page.getByText('Editie aangemaakt')).toBeVisible();
    const [ed] = await db<{ id: string; city_id: string; edition_date: string; status: string; intro_text: string }>('newsletter_editions?select=id,city_id,edition_date,status,intro_text&title=eq.C-Proefeditie');
    expect(ed).toMatchObject({ city_id: CITY, edition_date: date, status: 'draft', intro_text: 'C-proef intro' });

    await page.getByRole('tab', { name: /Plaatsingen/ }).click();
    const row = page.locator('tr', { hasText: 'C-Proefplaatsing' });
    await row.locator('button:has(svg.lucide-check)').click();
    await expect(page.getByText('Plaatsing bijgewerkt')).toBeVisible();
    expect((await db<{ status: string }>(`newsletter_placements?select=status&id=eq.${uid(K.nl, 2)}`))[0].status).toBe('approved');
    await page.getByRole('tab', { name: /Plaatsingen/ }).click();
    await page.locator('tr', { hasText: 'C-Proefplaatsing' }).getByRole('combobox').click();
    await page.getByRole('option', { name: 'C-Proefeditie' }).click();
    await expect(page.getByText('Plaatsing toegewezen aan editie')).toBeVisible();
    expect((await db<{ edition_id: string }>(`newsletter_placements?select=edition_id&id=eq.${uid(K.nl, 2)}`))[0].edition_id).toBe(ed.id);

    await page.getByRole('tab', { name: 'Edities' }).click();
    const edRow = page.locator('tr', { hasText: 'C-Proefeditie' });
    await expect(edRow.locator('td').nth(2)).toHaveText('1');
    await edRow.getByRole('button', { name: 'Maak mail' }).click();
    await expect(page.getByText(/Concept-mail gemaakt met 1 plaatsing/)).toBeVisible();
    const [camp] = await db<{ id: string; status: string; segment: string; custom_filter: { city_id: string }; html_content: string; sent_count: number }>(`email_campaigns?select=id,status,segment,custom_filter,html_content,sent_count&edition_id=eq.${ed.id}`);
    expect(camp).toMatchObject({ status: 'draft', segment: 'subscribers', custom_filter: { city_id: CITY }, sent_count: 0 });
    expect(camp.html_content).toContain('C-Proefplaatsing');
    expect(camp.html_content).toContain('C-proef intro');

    // Voorvertoning toont dezelfde inhoud als de opgeslagen mail.
    await page.getByRole('tab', { name: 'Campagnes' }).click();
    const cRow = page.locator('tr', { hasText: 'Nieuwsbrief: C-Proefeditie' });
    await cRow.getByRole('button').last().click();
    const prev = page.getByRole('dialog', { name: 'Email Preview' });
    await expect(prev).toContainText('C-Proefplaatsing');
    await expect(prev).toContainText('C-Proefeditie');
    await page.keyboard.press('Escape');

    // Gecontroleerde proefverzending: de stadseditie bereikt alleen de eigen testlezer.
    const audience = await db<{ email: string }>(`newsletter_subscribers?select=email&is_active=eq.true&city_id=eq.${CITY}`);
    expect(audience).toEqual([{ email: 'c-lezer@test.example' }]);
    const send = fnResponse(page, 'send-bulk-email');
    await cRow.getByRole('button', { name: 'Verstuur' }).click();
    const s = await send;
    expect(JSON.parse(s.request().postData() ?? '{}').campaign_id).toBe(camp.id);
    expect(s.status()).toBe(500);
    await expect(page.getByText('Fout: RESEND_API_KEY not configured')).toBeVisible();
    const [afterSend] = await db<{ status: string; sent_count: number }>(`email_campaigns?select=status,sent_count&id=eq.${camp.id}`);
    expect(afterSend).toEqual({ status: 'draft', sent_count: 0 });
    expect((await db<{ status: string }>(`newsletter_editions?select=status&id=eq.${ed.id}`))[0].status).toBe('draft');
  });
});

/* ------------------------------------------------------------------ Reviewverzoeken */

test.describe('Reviewverzoeken (echte serverfunctie)', () => {
  test('voorbeeld van de doelgroep roept de serverfunctie aan en laat de deduplicatie ongemoeid', async ({ page }) => {
    await arrange('sponsored_products', { id: uid(K.legacy, 1), dish_id: DISH, city_id: CITY });
    await arrange('sponsored_purchases', [
      { id: uid(K.legacy, 2), product_id: uid(K.legacy, 1), restaurant_id: R[0], purchased_by: U[0], price_paid: 49, starts_at: day(-40), expires_at: day(-1), is_active: false, review_request_sent_at: null },
      { id: uid(K.legacy, 3), product_id: uid(K.legacy, 1), restaurant_id: R[1], purchased_by: U[1], price_paid: 29, starts_at: day(-40), expires_at: day(-2), is_active: false, review_request_sent_at: day(-1) },
    ]);
    const calls: { url: string; status: number }[] = [];
    page.on('response', (r) => { if (r.url().includes('/functions/v1/send-upgrade-review-request')) calls.push({ url: r.url(), status: r.status() }); });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/admin/berichten/reviewverzoeken');
    await page.getByRole('button', { name: 'Preview kandidaten' }).click();
    await expect(page.getByText('Missing RESEND_API_KEY').first()).toBeVisible();
    await page.waitForTimeout(1000);
    // Preview doet precies één aanroep, met dry_run=1, en nooit het verzendpad.
    expect(calls.map((c) => [c.url.includes('dry_run=1'), c.status])).toEqual([[true, 500]]);
    await expect(page.getByRole('button', { name: 'Preview kandidaten' })).toBeEnabled();
    const sent = await db<{ id: string; review_request_sent_at: string | null }>(`sponsored_purchases?select=id,review_request_sent_at&${MINE}&order=id`);
    expect(sent[0].review_request_sent_at).toBeNull();
    expect(sent[1].review_request_sent_at).not.toBeNull();
    expect(errors).toEqual([]);
  });
});

/* ----------------------------------------------------------------- Reserveringsmail */

test.describe('Reserveringsmail (echte serverfunctie)', () => {
  test('voorbeeldtelling bevat alleen geclaimde actieve restaurants met website en zonder link', async ({ page }) => {
    const cutoff = day(-30);
    const dbCount = () => count('restaurants', `is_active=eq.true&reservation_url=is.null&website_url=not.is.null&claimed_by_owner_id=not.is.null&or=(reservation_reminder_sent_at.is.null,reservation_reminder_sent_at.lt.${cutoff})`);
    const shown = async (page: Page) => Number((await page.locator('p.text-2xl').innerText()).replace(/\D/g, ''));
    const mine = async () => (await db<{ id: string }>(`restaurants?select=id&${`id=in.(${R.join(',')})`}&is_active=eq.true&reservation_url=is.null&website_url=not.is.null&claimed_by_owner_id=not.is.null`)).map((r) => r.id);
    // Van de eigen selectie komt alleen Een in aanmerking: Twee heeft een link, Drie is niet geclaimd, Vier heeft geen website.
    expect(await mine()).toEqual([R[0]]);

    const first = fnResponse(page, 'notify-owners-missing-reservation');
    await page.goto('/admin/berichten/reserveringsmail');
    const res = await first;
    expect(JSON.parse(res.request().postData() ?? '{}').preview_only).toBe(true);
    await expect(page.locator('p.text-2xl')).not.toHaveText('...');
    const withOne = await shown(page);
    expect(withOne).toBe(await dbCount());

    await arrange('restaurants', { reservation_reminder_sent_at: day(-1) }, 'PATCH', `id=eq.${R[0]}`);
    await page.getByRole('button', { name: 'Vernieuw preview' }).click();
    await expect(page.locator('p.text-2xl')).toHaveText(String(withOne - 1));
    expect(await dbCount()).toBe(withOne - 1);
    // Verzenden wordt niet aangeklikt: de selectie bevat ook vaste testrestaurants zonder @test.example-adres.
  });
});

/* ----------------------------------------------------------------- Verzendwachtrij */

test.describe('Verzendwachtrij (echte database)', () => {
  test('wachtend en verstuurd kloppen, verzenden zonder mailsleutel laat de melding wachten', async ({ page }) => {
    await arrange('notification_queue', [
      { id: uid(K.notif, 1), user_id: U[0], restaurant_id: R[0], notification_type: 'new_restaurant', sent_at: null },
      { id: uid(K.notif, 2), user_id: U[1], restaurant_id: R[1], notification_type: 'new_restaurant', sent_at: day(-1) },
    ]);
    await page.goto('/admin/berichten/verzendwachtrij');
    const stat = (label: string) => page.locator('div.p-4', { hasText: label }).locator('p.text-2xl');
    await expect(stat('Totaal')).toHaveText(String(await count('notification_queue')));
    await expect(stat('Wachtend')).toHaveText(String(await count('notification_queue', 'sent_at=is.null')));
    await expect(stat('Verstuurd')).toHaveText(String(await count('notification_queue', 'sent_at=not.is.null')));
    // De lijst zelf: elke melding met restaurant en status.
    await expect(page.locator('tr', { hasText: 'C-Testbistro Een' })).toContainText('Wachtend');
    await expect(page.locator('tr', { hasText: 'C-Testbistro Een' })).toContainText('c-eigenaar-1@test.example');
    await expect(page.locator('tr', { hasText: 'C-Testbistro Twee' })).toContainText('Verstuurd');
    await page.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Wachtend' }).click();
    await expect(stat('Wachtend')).toHaveText(String(await count('notification_queue', 'sent_at=is.null')));
    await expect(page.locator('tr', { hasText: 'C-Testbistro Twee' })).toHaveCount(0);
    await expect(page.locator('tr', { hasText: 'C-Testbistro Een' })).toHaveCount(1);

    // Alleen verzenden als elke wachtende melding een eigen testontvanger heeft.
    const pending = await db<{ user_id: string }>('notification_queue?select=user_id&sent_at=is.null');
    expect(pending.map((p) => p.user_id)).toEqual([U[0]]);
    const send = fnResponse(page, 'send-new-restaurant-notifications');
    await page.getByRole('button', { name: /Verstuur \(1\)/ }).click();
    const r = await send;
    expect(r.status()).toBe(200);
    expect((await r.json()).processed).toBe(0);
    await expect(page.getByText('0 notificaties verstuurd van 0')).toBeVisible();
    const [row] = await db<{ sent_at: string | null }>(`notification_queue?select=sent_at&id=eq.${uid(K.notif, 1)}`);
    expect(row.sent_at).toBeNull();
  });
});

/* ---------------------------------------------------------------------- Voorverkoop */

test.describe('Voorverkoop (echte database)', () => {
  test('doelgroep per pagina en per restaurant, filters en een statuswijziging voor het hele restaurant', async ({ page }) => {
    await arrange('presale_targets', [
      { pagina_slug: 'c-proef-a', stad: CITY_NAME, gerecht: 'C-Gerecht A', positie: 1, totaal: 6, restaurant_id: R[0] },
      { pagina_slug: 'c-proef-b', stad: CITY_NAME, gerecht: 'C-Gerecht B', positie: 3, totaal: 6, restaurant_id: R[0] },
      { pagina_slug: 'c-proef-a', stad: CITY_NAME, gerecht: 'C-Gerecht A', positie: 2, totaal: 6, restaurant_id: R[1] },
    ]);
    const stored = await db<{ restaurant_id: string }>(`presale_targets?select=restaurant_id&stad=eq.${CITY_NAME}`);
    await page.goto('/admin/berichten/voorverkoop');
    const cityBtn = page.locator('button.rounded-full', { hasText: CITY_NAME });
    await expect(cityBtn).toHaveText(`${CITY_NAME} ${stored.length}`);
    await cityBtn.click();
    await expect(page.getByText(`${stored.length} resultaten`)).toBeVisible();
    await expect(page.getByTestId('presale-row')).toHaveCount(3);
    await page.getByLabel('Zoek op restaurantnaam').fill('Twee');
    await expect(page.getByText('1 resultaten')).toBeVisible();
    await page.getByLabel('Zoek op restaurantnaam').fill('');

    await page.getByRole('radio', { name: /Per restaurant/ }).click();
    await expect(page.getByTestId('presale-group')).toHaveCount(new Set(stored.map((s) => s.restaurant_id)).size);
    const een = page.getByTestId('presale-group').filter({ hasText: 'C-Testbistro Een' });
    await expect(een.locator('td').nth(2)).toContainText('2');
    await expect(een.locator('td').nth(3)).toHaveText('#1');
    await een.getByRole('combobox', { name: 'Status C-Testbistro Een' }).click();
    await page.getByRole('option', { name: 'gebeld' }).click();
    await expect(page.getByText('Status opgeslagen')).toBeVisible();
    const rows = await db<{ restaurant_id: string; status: string; updated_at: string }>(`presale_targets?select=restaurant_id,status,updated_at&${MINE}&order=positie`);
    expect(rows.filter((r) => r.restaurant_id === R[0]).map((r) => r.status)).toEqual(['gebeld', 'gebeld']);
    expect(rows.filter((r) => r.restaurant_id === R[1]).map((r) => r.status)).toEqual(['nieuw']);

    // Statusfilter: alleen het restaurant met status gebeld blijft over.
    await page.locator('button.rounded-lg', { hasText: /^gebeld/ }).click();
    await expect(page.getByTestId('presale-group')).toHaveCount(1);
    await page.reload();
    await page.locator('button.rounded-full', { hasText: CITY_NAME }).click();
    await page.getByLabel('Zoek op restaurantnaam').fill('C-Testbistro Een');
    await expect(page.getByTestId('presale-row')).toHaveCount(2);
    for (const r of await page.getByTestId('presale-row').all()) await expect(r.getByRole('combobox')).toHaveText('gebeld');
  });
});

/* ------------------------------------------------------------------- SEO-pagina's */

test.describe('SEO-pagina’s (echte database)', () => {
  test('gerecht per stad bewerken, snelle invoer en redactionele uitlichting laten de betaalde plek ongemoeid', async ({ page }) => {
    await arrange('seo_landing_pages', { id: uid(K.dish, 10), slug: PAGE_SLUG, dish_id: DISH, city_id: CITY, meta_title: 'C-proef meta', meta_description: 'C-proef', h1_title: 'C-Proefpagina', is_active: true, is_auto_generated: true });
    await arrange('uitgelicht_dishes', { dish_slug: 'c-proefgerecht', enabled: true });
    await arrange('package_orders', { id: uid(K.order, 20), restaurant_id: R[0], user_id: U[0], package: 'founding_partner', plan: 'month', page_slug: PAGE_SLUG, status: 'active', fulfillment_status: 'n_a', amount_cents: 4900 });
    const paid = async () => (await db(`package_orders?select=status,page_slug,amount_cents,updated_at&id=eq.${uid(K.order, 20)}`))[0];
    const paidBefore = await paid();

    await page.goto('/admin/catalogus/seo-paginas');
    // Redactionele uitlichting uitzetten en een tweede gerecht toevoegen.
    await page.getByRole('switch', { name: 'Uitgelicht voor c-proefgerecht' }).click();
    await expect.poll(async () => (await db<{ enabled: boolean }>('uitgelicht_dishes?select=enabled&dish_slug=eq.c-proefgerecht'))[0].enabled).toBe(false);
    await page.getByPlaceholder('Gerecht toevoegen, typ een naam').fill('C-Proefgerecht Tw');
    await page.getByRole('button', { name: 'C-Proefgerecht Twee' }).click();
    await expect(page.getByText('Toegevoegd')).toBeVisible();
    expect(await count('uitgelicht_dishes', 'dish_slug=eq.c-proefgerecht-twee&enabled=eq.true')).toBe(1);

    // Gerecht per stad: titel bewerken.
    await page.getByPlaceholder('Zoek op slug, titel, gerecht of stad...').fill(PAGE_SLUG);
    const row = page.locator('tr', { hasText: `/eten/${PAGE_SLUG}` });
    await expect(row).toContainText('C-Proefgerecht');
    await expect(row).toContainText(CITY_NAME);
    await row.getByTitle('Bewerken').click();
    const dlg = page.getByRole('dialog', { name: 'SEO Pagina bewerken' });
    await dlg.locator('div:has(> label:text-is("H1 Titel")) input').fill('C-Beste proefgerecht in C-Proefstad');
    await dlg.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Pagina opgeslagen')).toBeVisible();
    const [pg] = await db<{ h1_title: string; slug: string; is_auto_generated: boolean; dish_id: string; city_id: string }>(`seo_landing_pages?select=h1_title,slug,is_auto_generated,dish_id,city_id&id=eq.${uid(K.dish, 10)}`);
    expect(pg).toEqual({ h1_title: 'C-Beste proefgerecht in C-Proefstad', slug: PAGE_SLUG, is_auto_generated: false, dish_id: DISH, city_id: CITY });

    // Snelle invoer: nieuwe pagina voor gerecht 2 in de proefstad met één gekoppeld restaurant, zonder AI.
    await page.getByRole('button', { name: 'Quick SEO Page' }).click();
    const wiz = page.getByRole('dialog', { name: 'Quick SEO Page Wizard' });
    await wiz.getByRole('combobox').nth(0).click();
    await page.getByRole('option', { name: 'C-Proefgerecht Twee', exact: true }).click();
    await wiz.getByRole('combobox').nth(1).click();
    await page.getByRole('option', { name: CITY_NAME, exact: true }).click();
    await wiz.getByRole('button', { name: 'Volgende' }).click();
    await wiz.getByPlaceholder('Zoek restaurants...').fill('C-Testbistro Twee');
    await wiz.getByText('C-Testbistro Twee', { exact: true }).click();
    await wiz.getByRole('button', { name: 'Volgende' }).click();
    await wiz.getByRole('switch').click();
    const link = page.waitForResponse((r) => r.url().includes('/rest/v1/restaurant_dishes') && r.request().method() === 'POST');
    await wiz.getByRole('button', { name: 'Pagina aanmaken' }).click();
    const l = await link;
    expect(l.status()).toBe(201);
    const [quick] = await db<{ dish_id: string; city_id: string; h1_title: string }>('seo_landing_pages?select=dish_id,city_id,h1_title&slug=eq.c-proefgerecht-twee-c-proefstad');
    expect(quick).toEqual({ dish_id: DISH2, city_id: CITY, h1_title: 'Beste C-Proefgerecht Twee in C-Proefstad' });
    await expect(page.getByText('SEO pagina aangemaakt!')).toBeVisible();
    expect(await count('restaurant_dishes', `restaurant_id=eq.${R[1]}&dish_id=eq.${DISH2}`)).toBe(1);

    // De betaalde plek op de bewerkte pagina is niet geraakt.
    expect(await paid()).toEqual(paidBefore);
  });
});

/* ----------------------------------------------------------------------- Collecties */

test.describe('Collecties (echte database)', () => {
  test('restaurants en volgorde wijzigen, na herladen gelijk en Getest op blijft staan', async ({ page }) => {
    const C = uid(K.coll, 1);
    await arrange('collections', { id: C, slug: 'c-proefcollectie', title: 'C-Proefcollectie', sort_order: 900, is_active: false });
    await arrange('collection_restaurants', [
      { id: uid(K.coll, 11), collection_id: C, restaurant_id: R[0], sort_order: 1, tested_at: '2026-12-01' },
      { id: uid(K.coll, 12), collection_id: C, restaurant_id: R[1], sort_order: 2, tested_at: null },
    ]);
    await page.goto('/admin/catalogus/collecties');
    const row = page.locator('tr', { hasText: 'C-Proefcollectie' });
    await row.locator('td').nth(3).getByRole('button').click();
    const dlg = page.getByRole('dialog', { name: 'Restaurants in "C-Proefcollectie"' });
    await dlg.getByPlaceholder('Zoek restaurant...').fill('C-Testbistro Drie');
    await dlg.getByRole('button', { name: /C-Testbistro Drie/ }).click();
    await expect(page.getByText('Restaurant toegevoegd')).toBeVisible();
    const item = (name: string) => dlg.locator('div.flex.items-center.gap-3.p-3', { hasText: name });
    await item('C-Testbistro Twee').getByRole('button').click();
    await expect(page.getByText('Restaurant verwijderd uit collectie')).toBeVisible();
    const links = await db<{ restaurant_id: string; sort_order: number; tested_at: string | null }>(`collection_restaurants?select=restaurant_id,sort_order,tested_at&collection_id=eq.${C}&order=sort_order`);
    expect(links).toEqual([{ restaurant_id: R[0], sort_order: 1, tested_at: '2026-12-01' }, { restaurant_id: R[2], sort_order: 3, tested_at: null }]);
    await dlg.getByRole('button', { name: 'Sluiten' }).first().click();

    // Volgorde van de collectie wijzigen.
    await row.locator('button:has(svg.lucide-pencil)').click();
    const edit = page.getByRole('dialog').filter({ hasText: 'Volgorde' });
    await edit.locator('div:has(> label:text-is("Volgorde:")) input').fill('901');
    await edit.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText('Collectie bijgewerkt')).toBeVisible();
    expect((await db<{ sort_order: number }>(`collections?select=sort_order&id=eq.${C}`))[0].sort_order).toBe(901);

    await page.reload();
    await page.locator('tr', { hasText: 'C-Proefcollectie' }).locator('td').nth(3).getByRole('button').click();
    const again = page.getByRole('dialog', { name: 'Restaurants in "C-Proefcollectie"' });
    const names = again.locator('div.flex.items-center.gap-3.p-3 p.font-medium');
    await expect(names).toHaveText(['C-Testbistro Een', 'C-Testbistro Drie']);
    await expect(again.locator('div.flex.items-center.gap-3.p-3', { hasText: 'C-Testbistro Een' }).locator('input[type=date]')).toHaveValue('2026-12-01');
    // Er is geen bediening om restaurants binnen de collectie van plek te wisselen.
    await expect(again.getByRole('button', { name: /omhoog|omlaag|verplaats/i })).toHaveCount(0);
  });
});

/* -------------------------------------------------------------------- Bestellingen */

const PRODUCT: Record<string, string> = { founding_partner: 'Uitgelicht', menu_service: 'Menuservice', topplek: 'Topplek', groei: 'Groei', dominant: 'Dominant', collectieplek: 'Collectieplek' };
const money = (cents: number) => '€ ' + (cents / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

test.describe('Omzet › Bestellingen (echte database)', () => {
  test('alle producten met werkelijke status, Menuservice leveren verlaagt Vandaag, bestelwaarde blijft', async ({ page }) => {
    const orders = [
      { package: 'founding_partner', plan: 'month', status: 'active', page_slug: PAGE_SLUG, amount_cents: 4900, label: 'Actief' },
      { package: 'menu_service', plan: 'once', status: 'active', page_slug: null, amount_cents: 14900, label: 'Te leveren' },
      { package: 'topplek', plan: 'month', status: 'trialing', page_slug: PAGE_SLUG, amount_cents: 9900, label: 'Proefperiode' },
      { package: 'groei', plan: 'month', status: 'past_due', page_slug: PAGE_SLUG, amount_cents: 6900, label: 'Betaling achterstallig' },
      { package: 'dominant', plan: 'year', status: 'cancelled', page_slug: PAGE_SLUG, amount_cents: 99000, label: 'Geannuleerd' },
      { package: 'collectieplek', plan: 'month', status: 'active', page_slug: 'c-proefcollectie', amount_cents: 2500, label: 'Actief' },
    ];
    await arrange('package_orders', orders.map(({ label: _l, ...o }, i) => ({ id: uid(K.order, i + 1), restaurant_id: R[i], user_id: null, fulfillment_status: o.package === 'menu_service' ? 'todo' : 'n_a', ...o })));
    const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
    const monthValue = async () => (await db<{ amount_cents: number }>(`package_orders?select=amount_cents&created_at=gte.${start.toISOString()}`)).reduce((s, o) => s + o.amount_cents, 0);
    const MENU = 'package=eq.menu_service&fulfillment_status=eq.todo';

    await page.goto('/admin/omzet/bestellingen');
    const box = page.locator('.box', { has: page.locator('h2', { hasText: 'Bestellingen' }) });
    for (const [i, o] of orders.entries()) {
      const tr = box.locator('tr', { hasText: NAMES[i] });
      await expect(tr.locator('td').nth(1)).toHaveText(PRODUCT[o.package]);
      await expect(tr.locator('td').nth(2)).toHaveText(money(o.amount_cents));
      await expect(tr.locator('td').nth(4)).toHaveText(o.label);
    }
    const metric = (label: string) => page.locator('.metrics > div', { hasText: label }).locator('strong');
    const value = await monthValue();
    await expect(metric('Bestelwaarde')).toHaveText(money(value));
    const menuBefore = await count('package_orders', MENU);
    await expect(metric('Menuservice')).toHaveText(String(menuBefore));

    // Leveren via Vandaag › Menuservice.
    await page.goto('/admin/vandaag/menuservice');
    await expect(page.locator('.queue .boxhead .number')).toHaveText(String(menuBefore));
    const tr = page.locator('tr', { hasText: NAMES[1] });
    await expect(tr).toContainText('Nog leveren');
    await tr.getByRole('button', { name: 'Geleverd' }).click();
    await expect(tr).toContainText('Geleverd');
    const [o] = await db<{ fulfillment_status: string; status: string }>(`package_orders?select=fulfillment_status,status&id=eq.${uid(K.order, 2)}`);
    expect(o).toEqual({ fulfillment_status: 'done', status: 'active' });
    await page.reload();
    await expect(page.locator('.queue .boxhead .number')).toHaveText(String(menuBefore - 1));

    await page.goto('/admin/omzet/bestellingen');
    await expect(metric('Menuservice')).toHaveText(String(menuBefore - 1));
    await expect(metric('Bestelwaarde')).toHaveText(money(await monthValue()));
    expect(await monthValue()).toBe(value);
    await expect(box.locator('tr', { hasText: NAMES[1] }).locator('td').nth(4)).toHaveText('Actief');
  });
});

/* ------------------------------------------------------------- Archief › Oude producten */

test.describe('Omzet › Oude producten (echte database)', () => {
  test('oude plekken, gerechten en nieuwsbriefplaatsingen tellen zonder actuele orders', async ({ page }) => {
    await arrange('featured_slots', { id: uid(K.legacy, 10), city_id: CITY, cuisine: 'c-proef' });
    await arrange('featured_subscriptions', [
      { id: uid(K.legacy, 11), slot_id: uid(K.legacy, 10), restaurant_id: R[0], monthly_price: 99, total_monthly_price: 120, starts_at: day(-10), expires_at: day(20), status: 'active' },
      { id: uid(K.legacy, 12), slot_id: uid(K.legacy, 10), restaurant_id: R[3], monthly_price: 99, total_monthly_price: 99, starts_at: day(-60), expires_at: day(-30), status: 'expired' },
    ]);
    await arrange('sponsored_products', { id: uid(K.legacy, 1), dish_id: DISH, city_id: CITY });
    await arrange('sponsored_purchases', { id: uid(K.legacy, 2), product_id: uid(K.legacy, 1), restaurant_id: R[1], purchased_by: U[1], price_paid: 49, expires_at: day(20) });
    await arrange('newsletter_placements', [
      { id: uid(K.nl, 5), restaurant_id: R[2], title: 'C-Oud betaald', status: 'paid', price_paid: 15 },
      { id: uid(K.nl, 6), restaurant_id: R[2], title: 'C-Oud goedgekeurd', status: 'approved', price_paid: 15 },
    ]);
    // Actuele orders voor dezelfde restaurants: die horen niet in het archief.
    await arrange('package_orders', [
      { id: uid(K.order, 30), restaurant_id: R[0], package: 'founding_partner', plan: 'month', page_slug: PAGE_SLUG, status: 'active', fulfillment_status: 'n_a', amount_cents: 4900 },
      { id: uid(K.order, 31), restaurant_id: R[1], package: 'menu_service', plan: 'once', page_slug: null, status: 'active', fulfillment_status: 'todo', amount_cents: 14900 },
    ]);

    const feat = await db<{ status: string; total_monthly_price: number }>('featured_subscriptions?select=status,total_monthly_price');
    const spons = await db<{ price_paid: number }>('sponsored_purchases?select=price_paid');
    // Paid placements stay paid after an admin approves or publishes them.
    const paidNl = await db<{ price_paid: number }>('newsletter_placements?select=price_paid&status=in.(paid,approved,published)');
    const featured = feat.filter((f) => f.status === 'active').reduce((s, f) => s + Number(f.total_monthly_price), 0);
    const nl = paidNl.reduce((s, n) => s + Number(n.price_paid), 0);
    expect([featured, nl, spons.reduce((s, p) => s + Number(p.price_paid), 0)]).toEqual([120, 30, 49]);

    await page.goto('/admin/omzet/archief-oude-producten');
    const card = (label: string) => page.locator('div.p-4').filter({ has: page.getByText(label, { exact: true }) });
    await expect(card('Featured Spots').locator('p.text-2xl')).toHaveText('€120');
    await expect(card('Featured Spots')).toContainText('1 actief');
    // Actuele orders (4900 en 14900 cent) tellen niet mee: Een en Twee staan alleen met hun oude product in de lijst.
    await expect(page.locator('tr', { hasText: 'C-Testbistro Een' })).toHaveText(/€120$/);
    await expect(page.locator('tr', { hasText: 'C-Testbistro Twee' })).toHaveText(/€49$/);
    await expect(page.locator('tr', { hasText: /C-Testbistro/ })).toHaveCount(3);
    // Nieuwsbrief: de goedgekeurde (betaalde) plaatsing hoort mee te tellen.
    await expect(card('Nieuwsbrief').locator('p.text-2xl')).toHaveText(`€${nl}`);
    await expect(card('Nieuwsbrief')).toContainText(`${paidNl.length}x`);
    await expect(card('MRR oude producten (featured en nieuwsbrief)').locator('p.text-2xl')).toHaveText(`€${featured + nl}`);
    await expect(page.locator('tr', { hasText: 'C-Testbistro Drie' })).toHaveText(/€30$/);
  });
});

/* ------------------------------------------------------------------ Stadsspotlight */

test.describe('Omzet › Stadsspotlight (echte database)', () => {
  test('boekingen per stad en week tegen de bezetting uit de database, annuleren geeft de plek vrij', async ({ page }) => {
    const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const w1 = mon.toLocaleDateString('sv-SE');
    const next = new Date(mon); next.setDate(mon.getDate() + 7);
    const w2 = next.toLocaleDateString('sv-SE');
    const b = (n: number, r: number, week: string, status: string, extra = {}) => ({ id: uid(K.spot, n), restaurant_id: R[r], city_id: CITY, week_start: week, headline: `C-kop ${n}`, body: `C-tekst ${n}`, status, reserved_until: null, ...extra });
    await arrange('spotlight_bookings', [
      b(1, 0, w1, 'active'),
      b(2, 1, w1, 'pending_payment', { reserved_until: day(1) }),
      b(3, 2, w1, 'pending_payment', { reserved_until: day(-1) }),
      b(4, 3, w1, 'cancelled'),
      b(5, 0, w2, 'active'),
    ]);
    const taken = async (week: string) => rpc<number>('spotlight_taken', { p_city: CITY, p_week: week });
    expect([await taken(w1), await taken(w2)]).toEqual([2, 1]);

    await page.goto('/admin/omzet/stadsspotlight');
    const week = (iso: string) => page.locator('div.space-y-2', { has: page.locator('h3', { hasText: 'Week van ' + new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' }) }) });
    const ours = (iso: string) => week(iso).locator('div.rounded-lg.border', { hasText: CITY_NAME });
    await expect(ours(w2)).toHaveCount(1);
    await expect(ours(w2)).toContainText('Betaald');
    await expect(ours(w1).filter({ hasText: 'C-Testbistro Vier' })).toHaveCount(0);
    await expect(ours(w1).filter({ hasText: 'C-Testbistro Een' })).toContainText('Betaald');
    await expect(ours(w1).filter({ hasText: 'C-Testbistro Twee' })).toContainText('Wacht op betaling');
    // Verlopen reservering (Drie) telt niet mee, net als in spotlight_taken.
    await expect(ours(w1).filter({ hasText: 'C-Testbistro Drie' })).toHaveCount(0);
    await expect(ours(w1)).toHaveCount(await taken(w1));

    await ours(w1).filter({ hasText: 'C-Testbistro Twee' }).getByRole('button', { name: 'Annuleer' }).click();
    await expect(page.getByText(/Geannuleerd\. Betaald\?/)).toBeVisible();
    expect((await db<{ status: string }>(`spotlight_bookings?select=status&id=eq.${uid(K.spot, 2)}`))[0].status).toBe('cancelled');
    expect(await taken(w1)).toBe(1);
    await expect(ours(w1).filter({ hasText: 'C-Testbistro Twee' })).toHaveCount(0);
    await expect(ours(w1)).toHaveCount(1);
  });
});
