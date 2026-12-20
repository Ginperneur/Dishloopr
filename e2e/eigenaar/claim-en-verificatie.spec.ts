import { test, expect, type Page } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';

// One throwaway owner per run: a manual claim first, then an unverified claimed restaurant.
const { TEST_SUPABASE_URL: url = '', TEST_SUPABASE_ANON_KEY: anon = '', TEST_SUPABASE_SERVICE_KEY: service = '' } = process.env;
const ref = new URL(url).hostname.split('.')[0];
const email = `eigenaar-proef-${randomUUID().slice(0, 8)}@test.example`;
const password = randomBytes(18).toString('base64url');
let userId = '', session: unknown, restaurant: { id: string; name: string; claim_status: string | null };

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(url + path, { ...init, headers: { apikey: service, authorization: `Bearer ${service}`, 'content-type': 'application/json', prefer: 'return=representation', ...init.headers } });
  const body = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(body)}`);
  return body;
}

async function open(page: Page, path: string) {
  await page.addInitScript(([key, value]) => {
    localStorage.setItem(key, value);
    localStorage.setItem('dl_cookie_consent_v1', 'necessary');
    localStorage.setItem('dl_cookie_consent_v1_date', new Date().toISOString());
    const id = JSON.parse(value).user.id;
    localStorage.setItem('onboarding-shown-' + id, 'true');
  }, [`sb-${ref}-auth-token`, JSON.stringify(session)]);
  await page.goto(path);
}

// Owner of an unverified restaurant without a submitted claim.
async function claimRestaurant() {
  await api(`/rest/v1/restaurants?id=eq.${restaurant.id}`, { method: 'PATCH', body: JSON.stringify({ claimed_by_owner_id: userId, claim_status: 'claimed_unverified' }) });
  await api(`/rest/v1/restaurant_claims?user_id=eq.${userId}`, { method: 'DELETE' });
}

test.beforeAll(async () => {
  userId = (await api('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password, email_confirm: true }) })).id;
  [restaurant] = await api('/rest/v1/restaurants?select=id,name,claim_status&is_active=eq.true&claimed_by_owner_id=is.null&order=id&limit=1');
  await api('/rest/v1/restaurant_claims', { method: 'POST', body: JSON.stringify({ restaurant_id: restaurant.id, user_id: userId, status: 'pending', verification_method: 'manual_proof', verification_proof: { method: 'manual_proof', submitted_at: new Date().toISOString() } }) });
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  session = await res.json();
  if (!res.ok) throw new Error('Inloggen mislukt');
});

test.afterAll(async () => {
  if (restaurant) await api(`/rest/v1/restaurants?id=eq.${restaurant.id}`, { method: 'PATCH', body: JSON.stringify({ claimed_by_owner_id: null, claim_status: restaurant.claim_status }) });
  if (userId) {
    await api(`/rest/v1/restaurant_claims?user_id=eq.${userId}`, { method: 'DELETE' });
    await api(`/auth/v1/admin/users/${userId}`, { method: 'DELETE' });
  }
});

test('handmatige claim toont status in plaats van een leeg dashboard', async ({ page }) => {
  await open(page, '/eigenaar/vandaag');
  await expect(page.getByRole('heading', { name: 'Je aanvraag is in controle' })).toBeVisible();
  await expect(page.getByText(restaurant.name)).toBeVisible();
  await expect(page.getByText(/binnen 2 werkdagen/)).toBeVisible();
  await expect(page.getByText('Geen restaurants gevonden')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/eigenaar/claim-in-behandeling.png', fullPage: true });
});

test('Verifieer je restaurant opent de claimpagina met code, bewijsstuk en €1 via de bank', async ({ page }) => {
  await claimRestaurant();
  await open(page, '/eigenaar/vandaag');
  await page.getByRole('button', { name: 'Verifieer je restaurant' }).first().click();
  await expect(page).toHaveURL(/\/claim\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Bevestig je toegang' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /Upload een bewijsstuk/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Betaal €1 met je zakelijke rekening/ })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/Google|DNS|HTML|Micro-betaling|verrekend/);
  await page.screenshot({ path: 'test-results/eigenaar/verificatie-methodekeuze.png' });
});

test('Claimpagina: één veld zoekt op naam en op stad, ?restaurant= gaat naar de juiste vestiging', async ({ page }) => {
  const [r] = await api(`/rest/v1/restaurants?id=eq.${restaurant.id}&select=slug,cities(name)`);
  await open(page, '/claim');
  const field = page.getByRole('textbox', { name: 'Restaurant of stad' });
  await field.fill(restaurant.name);
  await expect(page.locator('main')).toContainText(restaurant.name, { timeout: 15_000 });
  await field.fill(r.cities.name);
  await expect(page.locator('main')).toContainText(restaurant.name, { timeout: 15_000 });
  await page.goto(`/claim?restaurant=${restaurant.id}`);
  await expect(page).toHaveURL(new RegExp(`/claim/${r.slug}$`), { timeout: 15_000 });
});

for (const [label, path] of [['Voeg restaurant toe', '/add-restaurant'], ['Open zoekpagina', '/search']] as const) {
  test(`Snel zoeken: ${label} gaat naar ${path}`, async ({ page }) => {
    await claimRestaurant();
    await open(page, '/eigenaar/vandaag');
    await expect(page.getByRole('button', { name: 'Verifieer je restaurant' }).first()).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('option', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(path + '$'));
  });
}

test('€1-betaling: de webhook-update past in de tabel en de eigenaar ziet "in afwachting"', async ({ page }) => {
  await claimRestaurant();
  // Owner picked the payment method but has not paid yet: nothing is in review.
  const [claim] = await api('/rest/v1/restaurant_claims', { method: 'POST', body: JSON.stringify({ restaurant_id: restaurant.id, user_id: userId, status: 'pending', verification_method: 'micro_payment' }) });
  await open(page, '/eigenaar/vandaag');
  await expect(page.getByRole('button', { name: 'Verifieer je restaurant' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Je aanvraag is in controle' })).toHaveCount(0);

  // The old webhook status breaks the table's status check, so every paid claim failed.
  await expect(api(`/rest/v1/restaurant_claims?id=eq.${claim.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'pending_admin_review' }) })).rejects.toThrow(/restaurant_claims_status_check/);
  // Same update as stripe-webhook now sends.
  const ts = new Date().toISOString();
  await api(`/rest/v1/restaurant_claims?id=eq.${claim.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'pending', verification_method: 'micro_payment', verification_completed_at: ts, verification_proof: { method: 'micro_payment', submitted_at: ts, stripe_session_id: 'cs_test_proef' } }) });

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Je aanvraag is in controle' })).toBeVisible();
  await expect(page.getByText(/controleren je aanvraag binnen 2 werkdagen/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Je aanvraag is in controle' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Verifieer je restaurant' }).first()).toHaveCount(0);
  await page.screenshot({ path: 'test-results/eigenaar/betaling-in-afwachting.png' });
});

// A restaurant hidden for its menu is claimable but not readable for the claimant,
// so the open-code box and the review box take the name from verify-claim.
test('verborgen restaurant: open code en controle tonen de naam, en geen oude rondleiding', async ({ page }) => {
  const [city] = await api('/rest/v1/cities?select=id&limit=1');
  const [hidden] = await api('/rest/v1/restaurants', { method: 'POST', body: JSON.stringify({ name: 'Verborgen Proefkeuken', slug: `verborgen-proef-${randomUUID().slice(0, 8)}`, city_id: city.id, address: 'Proefadres 1', website_url: 'https://dishloopr.com', is_active: false }) });
  await api('/rest/v1/restaurants_verborgen', { method: 'POST', body: JSON.stringify({ id: hidden.id, reden: 'menu', was_active: false }) });
  const claim = (body: object) => api('/rest/v1/restaurant_claims', { method: 'POST', body: JSON.stringify({ restaurant_id: hidden.id, user_id: userId, status: 'pending', ...body }) });
  try {
    await api(`/rest/v1/restaurant_claims?user_id=eq.${userId}`, { method: 'DELETE' });
    await claim({ verification_method: 'domain_email', verification_proof: { method: 'domain_email', email: 'info@dishloopr.com', sent_at: new Date().toISOString() } });
    await open(page, '/eigenaar');
    await expect(page.getByText(/Verborgen Proefkeuken\. Code verstuurd naar info@dishloopr\.com/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Begin met verifiëren')).toHaveCount(0);

    await api(`/rest/v1/restaurant_claims?user_id=eq.${userId}`, { method: 'DELETE' });
    await claim({ verification_method: 'manual_proof', verification_proof: { method: 'manual_proof', submitted_at: new Date().toISOString() } });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Je aanvraag is in controle' })).toBeVisible();
    await expect(page.getByText('Verborgen Proefkeuken')).toBeVisible();
  } finally {
    await api(`/rest/v1/restaurant_claims?restaurant_id=eq.${hidden.id}`, { method: 'DELETE' });
    await api(`/rest/v1/claim_activity_logs?restaurant_id=eq.${hidden.id}`, { method: 'DELETE' });
    await api(`/rest/v1/restaurants_verborgen?id=eq.${hidden.id}`, { method: 'DELETE' });
    await api(`/rest/v1/restaurants?id=eq.${hidden.id}`, { method: 'DELETE' });
  }
});
