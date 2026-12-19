import { test, expect, type Page } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';

// €1 claim verification in Stripe TEST mode against the isolated test project: a new user claims an
// unclaimed restaurant, pays €1 with iDEAL (Stripe's test bank), and the signed webhook must store
// the bank's account holder for the admin. A throwaway admin then approves it through verify-claim.
// Needs sk_test and the webhook secret on the test project (scripts/testproject-geheimen.sh).
test.describe.configure({ mode: 'serial', timeout: 180_000 });

const { TEST_SUPABASE_URL: url = '', TEST_SUPABASE_ANON_KEY: anon = '', TEST_SUPABASE_SERVICE_KEY: service = '' } = process.env;
const ref = new URL(url).hostname.split('.')[0];
type Restaurant = { id: string; name: string; slug: string; claim_status: string | null };
let restaurant: Restaurant;
const users: string[] = [];

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(url + path, { ...init, headers: { apikey: service, authorization: `Bearer ${service}`, 'content-type': 'application/json', prefer: 'return=representation', ...init.headers } });
  const body = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(body)}`);
  return body;
}

async function user() {
  const email = `claim-proef-${randomUUID().slice(0, 8)}@test.example`, password = randomBytes(18).toString('base64url');
  const id = (await api('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password, email_confirm: true }) })).id as string;
  users.push(id);
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const session = await res.json();
  if (!res.ok) throw new Error('Inloggen mislukt');
  return { id, session };
}

async function open(page: Page, session: { user: { id: string } }, path: string) {
  await page.addInitScript(([key, value]) => {
    localStorage.setItem(key, value);
    localStorage.setItem('dl_cookie_consent_v1', 'necessary');
    localStorage.setItem('dl_cookie_consent_v1_date', new Date().toISOString());
    localStorage.setItem('onboarding-shown-' + JSON.parse(value).user.id, 'true');
  }, [`sb-${ref}-auth-token`, JSON.stringify(session)]);
  await page.goto(path);
}

/** A field inside whichever Stripe frame holds it. */
async function field(page: Page, css: string) {
  for (let t = 0; t < 40; t++) {
    for (const f of page.frames()) {
      const l = f.locator(css).first();
      if (await l.isVisible().catch(() => false)) return l;
    }
    await page.waitForTimeout(500);
  }
  throw new Error(`Stripe-veld ${css} niet gevonden`);
}

test.beforeAll(async () => {
  // An unclaimed restaurant without any open claim, so this run cannot collide with another spec.
  const rows: Restaurant[] = await api('/rest/v1/restaurants?select=id,name,slug,claim_status&is_active=eq.true&claimed_by_owner_id=is.null&order=id.desc&limit=20');
  for (const r of rows) {
    if (!(await api(`/rest/v1/restaurant_claims?select=id&restaurant_id=eq.${r.id}`)).length) { restaurant = r; break; }
  }
  if (!restaurant) throw new Error('Geen vrij restaurant in het testproject');
});

test.afterAll(async () => {
  if (restaurant) {
    await api(`/rest/v1/restaurant_managers?restaurant_id=eq.${restaurant.id}`, { method: 'DELETE' });
    await api(`/rest/v1/restaurant_claims?restaurant_id=eq.${restaurant.id}`, { method: 'DELETE' });
    await api(`/rest/v1/restaurants?id=eq.${restaurant.id}`, { method: 'PATCH', body: JSON.stringify({ claimed_by_owner_id: null, claim_status: restaurant.claim_status }) });
  }
  for (const id of users) {
    await api(`/rest/v1/user_roles?user_id=eq.${id}`, { method: 'DELETE' });
    await api(`/auth/v1/admin/users/${id}`, { method: 'DELETE' });
  }
});

test('€1-claim: betalen met iDEAL, webhook bewaart de rekeninghouder, beheerder keurt goed', async ({ page }) => {
  const claimant = await user();
  await open(page, claimant.session, `/claim/${restaurant.slug}`);
  const payButton = page.getByRole('button', { name: /Betaal €1 met je zakelijke rekening/ });
  await payButton.waitFor({ timeout: 30_000 }).catch(async (e) => { await page.screenshot({ path: 'test-results/eigenaar/claim-betaling-start.png', fullPage: true }); throw e; });
  await payButton.click();
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });

  // Only bank methods are offered: no card form.
  await field(page, '[data-testid="hosted-payment-submit-button"], [data-testid="payment-form-submit-button"]');
  for (const f of page.frames()) {
    expect(await f.getByRole('button', { name: /^(Kaart|Card)$/ }).count()).toBe(0);
  }
  for (const f of page.frames()) {
    const ideal = f.getByRole('button', { name: /iDEAL/ });
    if (await ideal.count()) { await ideal.first().click(); break; }
  }
  const optional = async (css: string, act: (l: import('@playwright/test').Locator) => Promise<unknown>) => {
    for (const f of page.frames()) {
      const l = f.locator(css).first();
      if (await l.isVisible().catch(() => false) && await l.isEditable().catch(() => false)) {
        if (!(await l.inputValue().catch(() => ''))) await act(l);
        return;
      }
    }
  };
  await optional('select[name="ideal"], select[name="bank"], select[id*="ideal"]', l => l.selectOption({ index: 1 }));
  await optional('input[name="name"], input[name="billingName"]', l => l.fill('Sofie Vermeer'));
  await optional('select[name="country"], select[name="billingCountry"]', l => l.selectOption('NL'));
  await optional('input[name="addressLine1"], input[name="billingAddressLine1"]', l => l.fill('Damrak 1'));
  await optional('input[name="postalCode"], input[name="billingPostalCode"]', l => l.fill('1012 LG'));
  await optional('input[name="locality"], input[name="billingLocality"]', l => l.fill('Amsterdam'));
  // Close Stripe's address suggestions, which can cover the pay button.
  await page.keyboard.press('Escape');
  await page.screenshot({ path: 'test-results/eigenaar/claim-betaling-kassa.png', fullPage: true });
  await (await field(page, '[data-testid="hosted-payment-submit-button"], [data-testid="payment-form-submit-button"]')).click();

  // Stripe's test bank page: authorize the payment.
  await page.waitForURL(u => !u.hostname.startsWith('checkout.'), { timeout: 60_000 }).catch(async (e) => {
    await page.screenshot({ path: 'test-results/eigenaar/claim-betaling-vast.png', fullPage: true });
    throw e;
  });
  if (!/localhost/.test(page.url())) {
    const authorize = page.getByRole('link', { name: /Authorize Test Payment|Testbetaling autoriseren/i }).or(page.getByRole('button', { name: /Authorize Test Payment|Testbetaling autoriseren/i }));
    await authorize.first().click({ timeout: 30_000 }).catch(async (e) => {
      await page.screenshot({ path: 'test-results/eigenaar/claim-betaling-bank.png', fullPage: true });
      console.log('BANK URL', page.url());
      throw e;
    });
  }
  await page.waitForURL(new RegExp(`/claim/${restaurant.slug}\\?betaald=1`), { timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'Je aanvraag is ontvangen' })).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: 'test-results/eigenaar/claim-betaling-terug.png', fullPage: true });

  const [claim] = await api(`/rest/v1/restaurant_claims?restaurant_id=eq.${restaurant.id}&user_id=eq.${claimant.id}&select=id,status,verification_method,verification_proof,admin_notes`);
  expect(claim).toMatchObject({ status: 'pending', verification_method: 'micro_payment' });
  expect(claim.verification_proof.bank.type).toBe('ideal');
  expect(claim.verification_proof.bank.holder.length).toBeGreaterThan(0);
  expect(claim.admin_notes).toContain('Rekeninghouder volgens de bank');
  // Nothing is granted before review.
  const [before] = await api(`/rest/v1/restaurants?id=eq.${restaurant.id}&select=claim_status,claimed_by_owner_id`);
  expect(before.claimed_by_owner_id).toBeNull();

  const reviewer = await user();
  await api('/rest/v1/user_roles', { method: 'POST', body: JSON.stringify({ user_id: reviewer.id, role: 'admin' }) });
  const res = await fetch(`${url}/functions/v1/verify-claim`, {
    method: 'POST',
    headers: { apikey: anon, authorization: `Bearer ${reviewer.session.access_token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'admin_approve', claimId: claim.id }),
  });
  expect(res.status, await res.text()).toBe(200);
  const [after] = await api(`/rest/v1/restaurants?id=eq.${restaurant.id}&select=claim_status,claimed_by_owner_id`);
  expect(after).toMatchObject({ claim_status: 'verified_owner', claimed_by_owner_id: claimant.id });
  const [done] = await api(`/rest/v1/restaurant_claims?id=eq.${claim.id}&select=status,verification_method`);
  expect(done).toMatchObject({ status: 'verified', verification_method: 'micro_payment' });
});
