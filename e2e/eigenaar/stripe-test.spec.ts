import { test, expect, type Page } from '@playwright/test';
import { owner, open, api, type Owner } from './fixture';

// Real Stripe TEST-mode checkouts against the isolated test project: owner clicks the real button,
// pays in hosted Checkout with Stripe's published test card, returns, and the signed webhook must
// write the result to the database. Needs STRIPE_SECRET_KEY (sk_test) and STRIPE_WEBHOOK_SECRET
// on the test project (scripts/testproject-geheimen.sh). No real money moves.
test.describe.configure({ mode: 'serial', timeout: 180_000 });

let o: Owner;
test.beforeAll(async () => { o = await owner(); });
test.afterAll(async () => {
  if (o) await api(`/rest/v1/owner_pro_subscriptions?user_id=eq.${o.userId}`, { method: 'DELETE' });
  await o?.teardown();
});

/** Clicks `start`, follows Checkout (same tab or the new tab it opens), pays with test card 4242
 *  and returns the page once Stripe has sent it back to localhost. */
async function pay(page: Page, start: () => Promise<void>) {
  const popup = page.context().waitForEvent('page', { timeout: 30_000 }).catch(() => null);
  await start();
  const tab = await Promise.race([popup, page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 }).then(() => page)]) ?? page;
  page = tab;
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });
  // Checkout renders its form in nested Stripe frames; find each field in whichever frame holds it.
  const field = async (css: string) => {
    for (let t = 0; t < 40; t++) {
      for (const f of page.frames()) {
        const l = f.locator(css).first();
        if (await l.isVisible().catch(() => false)) return l;
      }
      await page.waitForTimeout(500);
    }
    throw new Error(`Stripe-veld ${css} niet gevonden`);
  };
  await (await field('[data-testid="payment-form-submit-button"], [data-testid="hosted-payment-submit-button"]'));
  for (const f of page.frames()) {
    const kaart = f.getByRole('button', { name: /^(Kaart|Card)$/ });
    if (await kaart.count()) { await kaart.first().click(); break; }
  }
  await (await field('input[name="cardnumber"], input[autocomplete="cc-number"]')).fill('4242424242424242');
  await (await field('input[name="exp-date"], input[autocomplete="cc-exp"]')).fill('1234');
  await (await field('input[name="cvc"], input[autocomplete="cc-csc"]')).fill('123');
  // A returning customer already has name and address saved in Stripe; fill them only when asked.
  const optional = async (css: string, act: (l: import('@playwright/test').Locator) => Promise<unknown>) => {
    for (const f of page.frames()) {
      const l = f.locator(css).first();
      if (await l.isVisible().catch(() => false) && await l.isEditable().catch(() => false)) {
        if (!(await l.inputValue().catch(() => ''))) await act(l);
        return;
      }
    }
  };
  await optional('input[name="name"]', l => l.fill('Sofie Vermeer'));
  await optional('select[name="country"]', l => l.selectOption('NL'));
  await optional('input[name="addressLine1"]', l => l.fill('Damrak 1'));
  await optional('input[name="postalCode"]', l => l.fill('1012 LG'));
  await optional('input[name="locality"]', l => l.fill('Amsterdam'));
  await (await field('[data-testid="payment-form-submit-button"], [data-testid="hosted-payment-submit-button"]')).click();
  await page.waitForURL(/localhost:\d+/, { timeout: 60_000 }).catch(async (e) => {
    await page.screenshot({ path: `test-results/eigenaar/stripe-vast-${Date.now()}.png`, fullPage: true });
    throw e;
  });
  return page;
}

/** Polls until the webhook has written what `check` looks for. */
async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string) {
  let last: T | undefined;
  for (let i = 0; i < 30; i++) {
    last = await read();
    if (ok(last)) return last;
    await new Promise(r => setTimeout(r, 2_000));
  }
  throw new Error(`${what}: webhook schreef niets binnen 60 s. Laatste stand: ${JSON.stringify(last)}`);
}

test('Extra tag: €5 per maand via de kassa, webhook zet de tag aan', async ({ page }) => {
  const r = o.restaurants[0];
  const [before] = await api(`/rest/v1/restaurants?id=eq.${r.id}&select=cuisines`);
  await api(`/rest/v1/restaurants?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ cuisines: ['Italiaans'] }) });
  try {
    await open(page, o, '/eigenaar/aanbod');
    await page.getByRole('button', { name: 'Extra tag toevoegen' }).first().click();
    await page.getByRole('combobox').filter({ hasText: 'Kies tag' }).click();
    const tag = (await page.getByRole('option').first().textContent())!.trim();
    await page.getByRole('option').first().click();
    const back = await pay(page, () => page.getByRole('button', { name: /mnd excl\. btw/ }).click());
    await expect(back).toHaveURL(/tag_added=/);
    const rows = await until(
      () => api(`/rest/v1/restaurant_tag_subscriptions?restaurant_id=eq.${r.id}&select=tag_value,is_active,stripe_subscription_id`),
      (v: { is_active: boolean }[]) => v.some(t => t.is_active), 'Extra tag');
    expect(rows[0]).toMatchObject({ tag_value: tag, is_active: true });
    expect(rows[0].stripe_subscription_id).toMatch(/^sub_/);
  } finally {
    await api(`/rest/v1/restaurant_tag_subscriptions?restaurant_id=eq.${r.id}`, { method: 'DELETE' });
    await api(`/rest/v1/restaurants?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ cuisines: before.cuisines }) });
  }
});

test('Menuservice eenmalig: kassa vanaf de pakketpagina, webhook maakt een bestelling met taak', async ({ page }) => {
  const r = o.restaurants[0];
  await open(page, o, `/voor-restaurants/pakketten?slug=${r.slug}&pakket=menu`);
  await page.getByRole('combobox').selectOption('eenmalig');
  await page.getByLabel('Ik heb de pagina en de kosten gecontroleerd.').check();
  const back = await pay(page, () => page.getByRole('button', { name: /Verder naar Stripe/ }).click());
  await expect(back).toHaveURL(/package_checkout=success|\/eigenaar/);
  const rows = await until(
    () => api(`/rest/v1/package_orders?restaurant_id=eq.${r.id}&select=package,status,fulfillment_status`),
    (v: { package: string }[]) => v.some(x => x.package === 'menu_service'), 'Menuservice');
  expect(rows.find((x: { package: string }) => x.package === 'menu_service').fulfillment_status).toMatch(/^(todo|in_progress)$/);
  await api(`/rest/v1/package_orders?restaurant_id=eq.${r.id}&stripe_session_id=not.is.null`, { method: 'DELETE' });
});

test('Uitgelicht per maand: kassa vanaf de pakketpagina, webhook maakt de bestelling voor die pagina', async ({ page }) => {
  const r = o.restaurants[0];
  await open(page, o, `/voor-restaurants/pakketten?slug=${r.slug}&pakket=uitgelicht`);
  const pageSelect = page.locator('select').first();
  const none = page.getByText(/staat nog niet op een pagina met betaalde plekken/);
  await expect(pageSelect.or(none)).toBeVisible({ timeout: 20_000 });
  test.skip(await none.isVisible(), 'Geblokkeerd: het testproject heeft geen gerechtpagina met 10 of meer restaurants, dus geen Uitgelicht-plek om te kopen');
  const slug = await pageSelect.inputValue();
  await page.getByLabel('Ik heb de pagina en de kosten gecontroleerd.').check();
  const back = await pay(page, () => page.getByRole('button', { name: /Verder naar Stripe/ }).click());
  await expect(back).toHaveURL(/localhost/);
  const rows = await until(
    () => api(`/rest/v1/package_orders?restaurant_id=eq.${r.id}&stripe_session_id=not.is.null&select=package,page_slug,status,plan`),
    (v: { package: string }[]) => v.some(x => x.package === 'founding_partner'), 'Uitgelicht');
  expect(rows.find((x: { package: string }) => x.package === 'founding_partner')).toMatchObject({ page_slug: slug, status: 'active', plan: 'month' });
  await back.screenshot({ path: 'test-results/eigenaar/stripe-uitgelicht-terug.png', fullPage: true });
  await api(`/rest/v1/package_orders?restaurant_id=eq.${r.id}&stripe_session_id=not.is.null`, { method: 'DELETE' });
});

test('Evenement: €5 per maand via de kassa, webhook zet het online', async ({ page }) => {
  const r = o.restaurants[0];
  const soon = new Date(Date.now() + 7 * 86_400_000).toISOString();
  const [ev] = await api('/rest/v1/restaurant_events', { method: 'POST', body: JSON.stringify({ restaurant_id: r.id, title: 'Proef pubquiz Stripe', event_type: 'pubquiz', event_date: soon, is_active: true, promotion_status: 'unpaid', recurrence: 'none' }) });
  try {
    await open(page, o, '/eigenaar/kalender');
    await pay(page, () => page.getByRole('button', { name: /Zet online voor €5 per maand/ }).click());
    const rows = await until(
      () => api(`/rest/v1/restaurant_events?id=eq.${ev.id}&select=promotion_status`),
      (v: { promotion_status: string }[]) => v[0]?.promotion_status === 'paid', 'Evenement');
    expect(rows[0].promotion_status).toBe('paid');
  } finally {
    await api(`/rest/v1/restaurant_events?id=eq.${ev.id}`, { method: 'DELETE' });
  }
});

test('Stadsspotlight: week kiezen, betalen, webhook zet de boeking actief', async ({ page }) => {
  const r = o.restaurants[0];
  await open(page, o, '/eigenaar/aanbod');
  const week = page.locator('fieldset').filter({ hasText: 'Kies je weken' }).locator('input[type=checkbox]:not([disabled])').first();
  await expect(week).toBeVisible({ timeout: 20_000 });
  await week.check();
  await page.locator('#spot-head').fill('Nieuw wintermenu');
  await page.locator('#spot-body').fill('Stoofvlees en een driegangenmenu.');
  try {
    await pay(page, () => page.getByRole('button', { name: 'Boek en betaal' }).click());
    const rows = await until(
      () => api(`/rest/v1/spotlight_bookings?restaurant_id=eq.${r.id}&select=status,stripe_session_id`),
      (v: { status: string }[]) => v.some(b => b.status === 'active'), 'Stadsspotlight');
    expect(rows.find((b: { status: string }) => b.status === 'active').stripe_session_id).toMatch(/^cs_test_/);
  } finally {
    await api(`/rest/v1/spotlight_bookings?restaurant_id=eq.${r.id}`, { method: 'DELETE' });
  }
});

test('Nieuwsbrief: plaatsing betalen, webhook zet hem op betaald', async ({ page }) => {
  const r = o.restaurants[0];
  await open(page, o, '/eigenaar/aanbod');
  const edition = page.locator('input[type=radio][name=edition]:not([disabled])').first();
  await expect(edition).toBeVisible({ timeout: 20_000 });
  await edition.check();
  await page.getByPlaceholder(/Titel van je actie/).fill('2e pizza gratis');
  try {
    await pay(page, () => page.getByRole('button', { name: 'Betaal & Plaatsen' }).click());
    const rows = await until(
      () => api(`/rest/v1/newsletter_placements?restaurant_id=eq.${r.id}&select=status,stripe_payment_id`),
      (v: { status: string }[]) => v.some(x => x.status === 'paid'), 'Nieuwsbrief');
    expect(rows.find((x: { status: string }) => x.status === 'paid').stripe_payment_id).toMatch(/^pi_/);
  } finally {
    await api(`/rest/v1/newsletter_placements?restaurant_id=eq.${r.id}`, { method: 'DELETE' });
  }
});

test('Owner Pro per maand: echte kassa, webhook zet Pro aan, beheren opent het Stripe-portaal', async ({ page }) => {
  const r = o.restaurants[0];
  await open(page, o, '/eigenaar/pro');
  const back = await pay(page, () => page.getByRole('button', { name: /^Maandelijks/ }).click());
  await expect(back).toHaveURL(/pro_checkout=success|\/eigenaar\/resultaat/);
  const subs = await until(
    () => api(`/rest/v1/owner_pro_subscriptions?user_id=eq.${o.userId}&select=status,provider,billing_interval`),
    (rows: { status: string }[]) => rows.some(s => s.status === 'active'), 'Owner Pro');
  expect(subs[0].status).toBe('active');
  const [row] = await api(`/rest/v1/restaurants?id=eq.${r.id}&select=owner_tier`);
  expect(row.owner_tier).toBe('pro');
  await back.screenshot({ path: 'test-results/eigenaar/stripe-pro-terug.png', fullPage: true });
});

test('Facturen: de Pro-betaling staat als factuur met PDF uit Stripe', async ({ page }) => {
  await open(page, o, '/eigenaar/facturen');
  await expect(page.getByRole('link', { name: /PDF/ }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('main')).toContainText(/Owner Pro/);
  await page.screenshot({ path: 'test-results/eigenaar/stripe-facturen.png', fullPage: true });
});

test('Pro beheren: knop opent het Stripe-portaal; opzeggen daar komt via de webhook terug', async ({ page }) => {
  await open(page, o, '/eigenaar/pro');
  const popup = page.context().waitForEvent('page', { timeout: 30_000 }).catch(() => null);
  await page.getByRole('button', { name: 'Beheer abonnement' }).click();
  const portal = await Promise.race([popup, page.waitForURL(/billing\.stripe\.com/, { timeout: 30_000 }).then(() => page)]) ?? page;
  await portal.waitForURL(/billing\.stripe\.com/, { timeout: 30_000 });
  await portal.waitForLoadState('networkidle').catch(() => null);
  await portal.waitForTimeout(5_000);
  await expect(portal.getByText(/Owner Pro/).first()).toBeVisible();
  await portal.screenshot({ path: 'test-results/eigenaar/stripe-portaal.png', fullPage: true });
  await portal.getByRole('link', { name: /Owner Pro/ }).first().click();
  await portal.getByRole('link', { name: 'Abonnement opzeggen' }).click();
  await portal.getByRole('button', { name: 'Tariefplan annuleren' }).click();
  const subs = await until(
    () => api(`/rest/v1/owner_pro_subscriptions?user_id=eq.${o.userId}&select=status,cancel_at_period_end`),
    (rows: { cancel_at_period_end: boolean }[]) => rows.some(s => s.cancel_at_period_end), 'Pro opzeggen');
  expect(subs[0].status).toBe('active');
});
