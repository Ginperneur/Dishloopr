import { test, expect, type Page } from '@playwright/test';
import { owner, open, api, type Owner } from './fixture';

// Real Stripe TEST-mode checkouts against the isolated test project: owner clicks the real button,
// pays in hosted Checkout with Stripe's published test card, returns, and the signed webhook must
// write the result to the database. Needs STRIPE_SECRET_KEY (sk_test) and STRIPE_WEBHOOK_SECRET
// on the test project (scripts/testproject-geheimen.sh). No real money moves.
test.describe.configure({ mode: 'serial', timeout: 180_000 });

let o: Owner;
test.beforeAll(async () => { o = await owner(); await seedPage(); await seedCollection(); });
test.afterAll(async () => {
  if (o) await clearCollection();
  if (o) await clearPage();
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
  // The webhook started run-menu-service, which leaves a menu import row for the restaurant.
  await api(`/rest/v1/restaurant_menus?restaurant_id=eq.${r.id}`, { method: 'DELETE' });
});

test('Uitgelicht per maand: kassa, webhook, Founding-rapport, label Betaald en factuur', async ({ page }) => {
  const r = o.restaurants[0];
  try {
    expect(await buyPlace(page, 'uitgelicht', 'founding_partner')).toMatchObject({ page_slug: PAGE, status: 'active', plan: 'month' });
    // Owner: the place, its status, cost and minimum term in Mijn pakketten, with the monthly report switch.
    await open(page, o, '/eigenaar/zichtbaarheid');
    const card = page.locator('div.rounded-lg.border.p-4').filter({ hasText: `/${PAGE}` });
    await expect(card).toBeVisible({ timeout: 20_000 });
    await expect(card).toContainText('Actief');
    await expect(card).toContainText(/€\d+ per maand excl\. btw\. Minimale looptijd tot \d+-\d+-20\d\d\./);
    await expect(page.getByRole('switch', { name: 'Maandrapport Founding Partner' })).toBeChecked();
    await page.screenshot({ path: 'test-results/eigenaar/stripe-uitgelicht-pakketten.png', fullPage: true });
    // Guest: a separate Uitgelicht block labelled Betaald, and the restaurant keeps its place in the list.
    await page.goto(`/eten/${PAGE}`);
    const block = page.locator('div.mb-10').filter({ has: page.getByRole('heading', { name: 'Uitgelicht' }) });
    await expect(block.getByText('Betaald', { exact: true }).first()).toBeVisible({ timeout: 20_000 });
    await expect(block).toContainText(r.name);
    await expect.poll(() => page.getByRole('link', { name: new RegExp(r.name) }).count()).toBeGreaterThanOrEqual(2);
    await page.screenshot({ path: 'test-results/eigenaar/stripe-uitgelicht-publiek.png', fullPage: true });
    // Invoice: Stripe names the product and the page.
    await open(page, o, '/eigenaar/facturen');
    await expect(page.locator('main')).toContainText(/Uitgelicht.*Miso ramen/, { timeout: 30_000 });
  } finally { await clearOrders(); }
});

test('Uitgelicht per jaar: Jaar vooruit kiezen, kassa rekent het jaartarief, webhook maakt een jaarbestelling', async ({ page }) => {
  const r = o.restaurants[0];
  try {
    await open(page, o, `/voor-restaurants/pakketten?slug=${r.slug}&pakket=uitgelicht`);
    await expect(page.locator('select').first()).toHaveValue(PAGE, { timeout: 20_000 });
    await page.getByLabel('Looptijd').selectOption('year');
    await expect(page.getByText('Je betaalt het jaar vooruit. Daarna kun je per jaar opzeggen.')).toBeVisible();
    await page.getByLabel('Ik heb de pagina en de kosten gecontroleerd.').check();
    await pay(page, async () => {
      await page.getByRole('button', { name: /Verder naar Stripe/ }).click();
      await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });
      await expect(page.getByText(/€\s?590,00/).first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(/per jaar|jaarlijks/i).first()).toBeVisible();
    });
    const rows = await until(
      () => api(`/rest/v1/package_orders?restaurant_id=eq.${r.id}&stripe_session_id=not.is.null&select=package,page_slug,status,plan,amount_cents`),
      (v: { package: string }[]) => v.some(x => x.package === 'founding_partner'), 'Uitgelicht per jaar');
    expect(rows.find((x: { package: string }) => x.package === 'founding_partner')).toMatchObject({ page_slug: PAGE, status: 'active', plan: 'year', amount_cents: 59000 });
    await open(page, o, '/eigenaar/zichtbaarheid');
    await expect(page.locator('div.rounded-lg.border.p-4').filter({ hasText: `/${PAGE}` })).toContainText('€590 per jaar excl. btw.', { timeout: 20_000 });
  } finally { await clearOrders(); }
});

// A dish page (Miso ramen) in the owner's city with the owner's restaurant and 11 others, so places can
// be bought. Created here and removed again in clearPage(); the test project has no landing pages.
const DISH = '0000000c-0000-4000-8000-000000000002';
const PAGE = 'miso-ramen-proef';
const seeded: { links: string[]; restore: { id: string; status: string }[] } = { links: [], restore: [] };
async function seedPage() {
  const r = o.restaurants[0];
  const [{ city_id }] = await api(`/rest/v1/restaurants?id=eq.${r.id}&select=city_id`);
  await api(`/rest/v1/dishes?id=eq.${DISH}`, { method: 'PATCH', body: JSON.stringify({ canonical_slug: 'miso-ramen' }) });
  await api('/rest/v1/uitgelicht_dishes', { method: 'POST', body: JSON.stringify({ dish_slug: 'miso-ramen', enabled: true }) });
  const others = await api(`/rest/v1/restaurants?select=id&is_active=eq.true&city_id=eq.${city_id}&id=neq.${r.id}&order=id&limit=11`);
  for (const id of [r.id, ...others.map((x: { id: string }) => x.id)]) {
    const [link] = await api(`/rest/v1/restaurant_dishes?restaurant_id=eq.${id}&dish_id=eq.${DISH}&select=id,status`);
    if (!link) {
      const [made] = await api('/rest/v1/restaurant_dishes', { method: 'POST', body: JSON.stringify({ restaurant_id: id, dish_id: DISH, status: 'approved_by_admin', source: 'admin' }) });
      seeded.links.push(made.id);
    } else if (!['approved_by_admin', 'verified_by_owner'].includes(link.status)) {
      seeded.restore.push(link);
      await api(`/rest/v1/restaurant_dishes?id=eq.${link.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved_by_admin' }) });
    }
  }
  await api('/rest/v1/seo_landing_pages', { method: 'POST', body: JSON.stringify({ slug: PAGE, dish_id: DISH, city_id, meta_title: 'Miso ramen (proef)', meta_description: 'Proefpagina in het testproject.', h1_title: 'Miso ramen', page_kind: 'dish', is_active: true }) });
}
async function clearPage() {
  await api(`/rest/v1/promo_bids?page_slug=eq.${PAGE}`, { method: 'DELETE' });
  await api(`/rest/v1/promo_markets?dish_id=eq.${DISH}`, { method: 'DELETE' });
  await api(`/rest/v1/package_orders?page_slug=eq.${PAGE}`, { method: 'DELETE' });
  await api(`/rest/v1/seo_landing_pages?slug=eq.${PAGE}`, { method: 'DELETE' });
  for (const id of seeded.links) await api(`/rest/v1/restaurant_dishes?id=eq.${id}`, { method: 'DELETE' });
  for (const l of seeded.restore) await api(`/rest/v1/restaurant_dishes?id=eq.${l.id}`, { method: 'PATCH', body: JSON.stringify({ status: l.status }) });
  await api('/rest/v1/uitgelicht_dishes?dish_slug=eq.miso-ramen', { method: 'DELETE' });
  await api(`/rest/v1/dishes?id=eq.${DISH}`, { method: 'PATCH', body: JSON.stringify({ canonical_slug: null }) });
}

// A collection (Ramen, proef) matching that dish, with the same 12 restaurants in the owner's city, so a
// collection place can be bought. The owner's restaurant gets a photo when it has none; both are undone.
const COL = 'ramen-proef';
const col: { id?: string; page?: string; images?: string[] | null } = {};
async function seedCollection() {
  const r = o.restaurants[0];
  const [{ city_id, images }] = await api(`/rest/v1/restaurants?id=eq.${r.id}&select=city_id,images`);
  const [{ slug: city }] = await api(`/rest/v1/cities?id=eq.${city_id}&select=slug`);
  const [made] = await api('/rest/v1/collections', { method: 'POST', body: JSON.stringify({ slug: COL, title: 'Ramen (proef)', match_dishes: ['miso-ramen'], is_active: true }) });
  col.id = made.id;
  col.page = `collectie--${COL}--${city}`;
  const linked = await api(`/rest/v1/restaurant_dishes?dish_id=eq.${DISH}&status=in.(approved_by_admin,verified_by_owner)&select=restaurant_id,restaurant:restaurants!inner(city_id)&restaurant.city_id=eq.${city_id}`);
  await api('/rest/v1/collection_entries', { method: 'POST', body: JSON.stringify(linked.map((x: { restaurant_id: string }) => ({ collection_id: made.id, restaurant_id: x.restaurant_id, city_id, eligible: true }))) });
  if (!images?.length) {
    col.images = images;
    await api(`/rest/v1/restaurants?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ images: ['/placeholder.svg'] }) });
  }
}
async function clearCollection() {
  if (col.page) await api(`/rest/v1/package_orders?page_slug=eq.${col.page}`, { method: 'DELETE' });
  if (col.id) {
    await api(`/rest/v1/collection_entries?collection_id=eq.${col.id}`, { method: 'DELETE' });
    await api(`/rest/v1/collections?id=eq.${col.id}`, { method: 'DELETE' });
  }
  if (col.images !== undefined) await api(`/rest/v1/restaurants?id=eq.${o.restaurants[0].id}`, { method: 'PATCH', body: JSON.stringify({ images: col.images }) });
}

/** Buys `pakket` on the proof page and returns the order. */
async function buyPlace(page: Page, pakket: string, pkg: string) {
  const r = o.restaurants[0];
  await open(page, o, `/voor-restaurants/pakketten?slug=${r.slug}&pakket=${pakket}`);
  await expect(page.locator('select').first()).toHaveValue(PAGE, { timeout: 20_000 });
  await page.getByLabel('Ik heb de pagina en de kosten gecontroleerd.').check();
  await pay(page, () => page.getByRole('button', { name: /Verder naar Stripe/ }).click());
  const rows = await until(
    () => api(`/rest/v1/package_orders?restaurant_id=eq.${r.id}&stripe_session_id=not.is.null&select=id,package,page_slug,status,plan`),
    (v: { package: string }[]) => v.some(x => x.package === pkg), pkg);
  return rows.find((x: { package: string }) => x.package === pkg);
}
async function clearOrders() {
  await api(`/rest/v1/package_orders?page_slug=eq.${PAGE}`, { method: 'DELETE' });
  // Groei and Dominant include Pro: recompute it, as a cancelled bundle would.
  await api('/rest/v1/rpc/sync_owner_pro_restaurants', { method: 'POST', body: JSON.stringify({ _user_id: o.userId }) });
}

test('Topplek: kassa vanaf de pakketpagina, webhook maakt de bestelling', async ({ page }) => {
  try {
    expect(await buyPlace(page, 'topplek', 'topplek')).toMatchObject({ page_slug: PAGE, status: 'active' });
  } finally { await clearOrders(); }
});

test('Topplek afgebroken: de eigen reservering telt niet als bezet, voor anderen wel', async ({ page }) => {
  const r = o.restaurants[0];
  try {
    await open(page, o, `/voor-restaurants/pakketten?slug=${r.slug}&pakket=topplek`);
    await expect(page.locator('select').first()).toHaveValue(PAGE, { timeout: 20_000 });
    await page.getByLabel('Ik heb de pagina en de kosten gecontroleerd.').check();
    await page.getByRole('button', { name: /Verder naar Stripe/ }).click();
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });
    // The owner leaves Stripe without paying: the place stays held for this restaurant.
    const holds = await api(`/rest/v1/package_checkout_holds?page_slug=eq.${PAGE}&select=restaurant_id,kind`);
    expect(holds).toEqual([{ restaurant_id: r.id, kind: 'topplek' }]);
    expect(await api('/rest/v1/rpc/pp_taken', { method: 'POST', body: JSON.stringify({ p_kind: 'topplek', p_page_slug: PAGE }) })).toBe(1);
    await open(page, o, `/voor-restaurants/pakketten?slug=${r.slug}&pakket=topplek`);
    await expect(page.locator('select').first()).toHaveValue(PAGE, { timeout: 20_000 });
    await expect(page.getByText(/Vol · Minimumbod/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Verder naar Stripe/ })).toBeVisible();
  } finally {
    await api(`/rest/v1/package_checkout_holds?page_slug=eq.${PAGE}`, { method: 'DELETE' });
  }
});

test('Topplek vol: het scherm vraagt een bod en bewaart het, zonder betaling', async ({ page }) => {
  const r = o.restaurants[0];
  // Another restaurant on the page holds the Topplek: the same order row a paid checkout writes.
  const [holder] = await api(`/rest/v1/restaurant_dishes?dish_id=eq.0000000c-0000-4000-8000-000000000002&restaurant_id=neq.${r.id}&select=restaurant_id&limit=1`);
  await api('/rest/v1/package_orders', { method: 'POST', body: JSON.stringify({ restaurant_id: holder.restaurant_id, package: 'topplek', plan: 'month', status: 'active', page_slug: PAGE, stripe_session_id: `cs_test_proef_${Date.now()}`, amount_cents: 19900, current_period_end: new Date(Date.now() + 30 * 86_400_000).toISOString() }) });
  try {
    await open(page, o, `/voor-restaurants/pakketten?slug=${r.slug}&pakket=topplek`);
    await expect(page.getByText(/Vol · Minimumbod/)).toBeVisible({ timeout: 20_000 });
    const field = page.getByLabel(/Je bod in euro/);
    const bid = Number(await field.getAttribute('min')) + 5;
    await field.fill(String(bid));
    await page.getByLabel('Ik heb de pagina en de kosten gecontroleerd.').check();
    await page.getByRole('button', { name: 'Bod plaatsen' }).click();
    await expect(page.getByText(/Bod geplaatst/)).toBeVisible({ timeout: 15_000 });
    const bids = await api(`/rest/v1/promo_bids?restaurant_id=eq.${r.id}&page_slug=eq.${PAGE}&select=amount_cents,status`);
    expect(bids).toEqual([expect.objectContaining({ amount_cents: Math.round(bid * 100), status: 'open' })]);
  } finally {
    await api(`/rest/v1/promo_bids?page_slug=eq.${PAGE}`, { method: 'DELETE' });
    await clearOrders();
  }
});

test('Collectieplek: kiezen in Collecties, betalen, webhook maakt de bestelling voor die collectie', async ({ page }) => {
  const r = o.restaurants[0];
  try {
    await open(page, o, '/eigenaar/collecties');
    const section = page.locator('section').filter({ has: page.getByRole('heading', { name: /Ramen \(proef\)/ }) });
    await section.getByRole('button', { name: 'Collectieplek kiezen' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(/Nog 3 van de 3 plekken vrij/).first()).toBeVisible({ timeout: 20_000 });
    await pay(page, () => dialog.getByRole('button', { name: 'Verder naar betalen' }).click());
    const rows = await until(
      () => api(`/rest/v1/package_orders?restaurant_id=eq.${r.id}&package=eq.collectieplek&select=page_slug,status,plan,amount_cents`),
      (v: { status: string }[]) => v.some(x => x.status === 'active'), 'Collectieplek');
    expect(rows[0]).toMatchObject({ page_slug: col.page, status: 'active', plan: 'month' });
    await open(page, o, '/eigenaar/zichtbaarheid');
    await expect(page.getByText(/Collectieplek in/)).toBeVisible({ timeout: 20_000 });
  } finally {
    await api(`/rest/v1/package_orders?page_slug=eq.${col.page}`, { method: 'DELETE' });
  }
});

test('Vraag doorsturen: gerecht kiezen, plek kopen, webhook zet de plek actief', async ({ page }) => {
  const r = o.restaurants[0];
  try {
    await open(page, o, '/eigenaar/aanbod');
    await page.getByRole('combobox').filter({ hasText: 'Kies een gerecht' }).click();
    await page.getByRole('option', { name: 'Miso ramen' }).click();
    await pay(page, () => page.getByRole('button', { name: /Koop deze plek voor/ }).click());
    const slots = await until(
      () => api(`/rest/v1/promo_slots?restaurant_id=eq.${r.id}&select=status,price_cents,market:promo_markets(product,dish_id)`),
      (v: { status: string }[]) => v.some(x => x.status === 'active'), 'Vraag doorsturen');
    expect(slots.find((x: { status: string }) => x.status === 'active')).toMatchObject({ market: { product: 'routing', dish_id: DISH } });
    await open(page, o, '/eigenaar/aanbod');
    await expect(page.getByText(/Miso ramen in/i).first()).toBeVisible({ timeout: 20_000 });
  } finally {
    await api(`/rest/v1/promo_slots?restaurant_id=eq.${r.id}`, { method: 'DELETE' });
    await api(`/rest/v1/promo_markets?product=eq.routing&dish_id=eq.${DISH}`, { method: 'DELETE' });
  }
});

test('Groei: kassa vanaf de pakketpagina, webhook maakt de bundel', async ({ page }) => {
  try {
    expect(await buyPlace(page, 'groei', 'groei')).toMatchObject({ page_slug: PAGE, status: 'active' });
    // Pro is part of the bundle.
    const [r] = await api(`/rest/v1/restaurants?id=eq.${o.restaurants[0].id}&select=owner_tier`);
    expect(r.owner_tier).toBe('pro');
  } finally { await clearOrders(); }
});

test('Dominant: kassa vanaf de pakketpagina, webhook maakt de bundel', async ({ page }) => {
  try {
    expect(await buyPlace(page, 'dominant', 'dominant')).toMatchObject({ page_slug: PAGE, status: 'active' });
    // Pro is part of the bundle.
    const [r] = await api(`/rest/v1/restaurants?id=eq.${o.restaurants[0].id}&select=owner_tier`);
    expect(r.owner_tier).toBe('pro');
  } finally { await clearOrders(); }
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

test('Owner Pro per jaar: na het vorige abonnement een jaarabonnement afsluiten, webhook zet Pro per jaar aan', async ({ page }) => {
  const r = o.restaurants[0];
  // Start without Pro: the monthly subscription of the tests above is removed from the database.
  await api(`/rest/v1/owner_pro_subscriptions?user_id=eq.${o.userId}`, { method: 'DELETE' });
  await api('/rest/v1/rpc/sync_owner_pro_restaurants', { method: 'POST', body: JSON.stringify({ _user_id: o.userId }) });
  await open(page, o, '/eigenaar/pro');
  await pay(page, () => page.getByRole('button', { name: /^Jaarlijks/ }).click());
  const subs = await until(
    () => api(`/rest/v1/owner_pro_subscriptions?user_id=eq.${o.userId}&select=status,provider,billing_interval`),
    (rows: { status: string }[]) => rows.some(s => s.status === 'active'), 'Owner Pro per jaar');
  expect(subs.find((s: { status: string }) => s.status === 'active').billing_interval).toMatch(/^year/);
  const [row] = await api(`/rest/v1/restaurants?id=eq.${r.id}&select=owner_tier`);
  expect(row.owner_tier).toBe('pro');
});
