import { test, expect, type Page } from '@playwright/test';
import { api, owner, open, type Owner } from './fixture';
import { summarizeMetrics, type SummaryRow } from '../../src/lib/metricRules';

// Proofs for the control-list rows that were still open (F026, F058, F079, F094, F147, A016),
// against the isolated test project. Every row added here is removed again afterwards.
const { TEST_SUPABASE_URL: url = '', TEST_SUPABASE_ANON_KEY: anon = '' } = process.env;
const chooser = (page: Page) => page.locator('.chooser').first();
async function pick(page: Page, name: string) {
  await chooser(page).click();
  await page.getByRole('dialog').getByRole('button', { name }).click();
  await expect(chooser(page)).toContainText(name);
}

test.describe('open punten', () => {
  let o: Owner;
  let tagsBefore: { id: string; cuisines: string[] | null }[] = [];
  test.beforeAll(async () => {
    o = await owner({ count: 2 });
    tagsBefore = await api(`/rest/v1/restaurants?select=id,cuisines&id=in.(${o.restaurants.map(r => r.id).join(',')})`);
  });
  test.afterAll(async () => {
    for (const r of tagsBefore) await api(`/rest/v1/restaurants?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ cuisines: r.cuisines }) });
    if (o) await api(`/rest/v1/owner_notifications?user_id=eq.${o.userId}`, { method: 'DELETE' });
    await o?.teardown();
  });

  test('F058 meldingen: elke link komt op de juiste plek en de gekozen vestiging blijft staan', async ({ page }) => {
    const b = o.restaurants[1];
    // The links promo-auctions writes (routing, collectie, other places).
    const items = [
      ['Collectieplek gewonnen', '/eigenaar/collecties', /\/eigenaar\/collecties$/],
      ['Vraag doorsturen gewonnen', '/owner-dashboard?tab=promotions', /\/eigenaar\/zichtbaarheid$/],
      ['Uitgelicht gewonnen', '/voor-restaurants/pakketten', /\/voor-restaurants\/pakketten$/],
    ] as const;
    for (const [title, link] of items) {
      await api('/rest/v1/owner_notifications', { method: 'POST', body: JSON.stringify({ user_id: o.userId, restaurant_id: b.id, type: 'payment', title, link }) });
    }
    await open(page, o, '/eigenaar/vandaag');
    await pick(page, b.name);
    for (const [title, , to] of items) {
      await page.getByRole('button', { name: /^Meldingen/ }).first().click();
      await page.getByText(title, { exact: true }).click();
      await expect(page).toHaveURL(to);
      if (String(to).includes('eigenaar')) await expect(chooser(page)).toContainText(b.name);
    }
    await expect.poll(async () => (await api(`/rest/v1/owner_notifications?select=title&is_read=eq.false&user_id=eq.${o.userId}`)).map((n: { title: string }) => n.title), { message: 'aangeklikte meldingen gelezen' }).toEqual([]);
  });

  test('F079 verborgen pagina: Vandaag meldt het en Menu toevoegen opent de menu-upload', async ({ page }) => {
    const a = o.restaurants[0];
    await api(`/rest/v1/restaurants?id=eq.${a.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: false }) });
    try {
      await open(page, o, '/eigenaar/vandaag');
      await expect(chooser(page)).toContainText(a.name);
      await expect(page.getByText('Je pagina is verborgen')).toBeVisible();
      await expect(page.getByText(/Voeg minstens \d+ gerechten toe/)).toBeVisible();
      await expect(page.getByText(/gevonden worden|vindbaar/i)).toHaveCount(0);
      await page.getByRole('button', { name: 'Menu toevoegen' }).first().click();
      await expect(page).toHaveURL(/\/eigenaar\/upload$/);
    } finally {
      await api(`/rest/v1/restaurants?id=eq.${a.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: true }) });
    }
  });

  for (const width of [1440, 390]) {
    test(`F094 Voorbeeld bekijken opent Zo zien gasten je pagina (${width} px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, o, '/eigenaar/pagina');
      await page.getByRole('button', { name: 'Voorbeeld bekijken' }).click();
      const dlg = page.getByRole('dialog');
      await expect(dlg.getByRole('heading', { name: 'Zo zien gasten je pagina' })).toBeVisible();
      await expect(dlg).toContainText(o.restaurants[0].name);
      await expect(dlg.getByRole('link', { name: /Open je pagina/ })).toHaveAttribute('href', '/restaurant/' + o.restaurants[0].slug);
      await page.keyboard.press('Escape');
      await expect(dlg).toHaveCount(0);
    });
  }

  test('F147 tags tonen de echte ruimte per vestiging, zonder belofte van onbeperkt', async ({ page }) => {
    const [a, b] = o.restaurants;
    await api(`/rest/v1/restaurants?id=eq.${a.id}`, { method: 'PATCH', body: JSON.stringify({ cuisines: ['Italiaans', 'Pizza'] }) });
    await api(`/rest/v1/restaurants?id=eq.${b.id}`, { method: 'PATCH', body: JSON.stringify({ cuisines: [] }) });
    await open(page, o, '/eigenaar/aanbod');
    const keuken = page.locator('div.space-y-2', { has: page.getByRole('heading', { name: 'Keuken', exact: true }) });
    await expect(chooser(page)).toContainText(a.name);
    await expect(keuken).toContainText('2/4 (1 gratis + max 3 extra)');
    await expect(keuken).toContainText('Italiaans');
    await pick(page, b.name);
    await expect(keuken).toContainText('0/4 (1 gratis + max 3 extra)');
    // Elsewhere on the page Pro lists unlimited simulations; the promise checked here is about tags.
    await expect(page.locator('.box', { hasText: 'Met tags verschijn je' }).first()).not.toContainText(/onbeperkt/i);
  });

  test('A016 Resultaat: de acht cijfers zijn gelijk aan restaurant_stats_summary over 30 dagen', async ({ page }) => {
    const a = o.restaurants[0];
    const day = (ago: number) => new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10);
    const seed: [string, string, number, number][] = [
      ['impressie', 'ramen', 40, 1], ['impressie', 'zoek', 12, 3], ['bekeken', 'zoek', 20, 2], ['website', 'zoek', 5, 1],
      ['telefoon', 'zoek', 3, 4], ['route', 'zoek', 2, 5], ['reserveren', 'zoek', 4, 6], ['menu', 'zoek', 1, 1], ['delen', 'zoek', 1, 2],
      ['impressie', 'ramen', 999, 45], // outside the 30 days: must not count
    ];
    await api('/rest/v1/restaurant_stats_daily', { method: 'POST', body: JSON.stringify(seed.map(([metric, context, n, ago]) => ({ restaurant_id: a.id, metric, context, n, dag: day(ago) }))) });
    try {
      const token = (o.session as { access_token: string }).access_token;
      const res = await fetch(`${url}/rest/v1/rpc/restaurant_stats_summary`, { method: 'POST', headers: { apikey: anon, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ p_restaurant_id: a.id, p_days: 30 }) });
      expect(res.ok, 'bron leesbaar als eigenaar').toBe(true);
      const m = summarizeMetrics(await res.json() as SummaryRow[]);
      expect(m.impressions, 'rij van 45 dagen telt niet mee').toBe(52);
      const nl = (x: number) => x.toLocaleString('nl-NL');
      const expected: [string, string][] = [
        ['Vertoningen', nl(m.impressions)], ['Paginaweergaven', nl(m.totalViews)], ['Klikken naar je site', nl(m.websiteClicks)],
        ['Klikken op Reserveren', nl(m.reservationClicks)], ['Route opvragen', nl(m.routeClicks)], ['Telefoon', nl(m.phoneClicks)],
        ['Alle klikken', nl(m.totalClicks)], ['Klikken per weergave', '80%'],
      ];
      await open(page, o, '/eigenaar/resultaat');
      const box = page.locator('.box', { hasText: 'Alle cijfers' }).first();
      await expect(box).toContainText('Vertoningen');
      const text = (await box.innerText()).replace(/\s+/g, ' ');
      for (const [label, value] of expected) expect(text, label).toContain(`${label} ${value}`);
      await expect(page.getByText('Je verscheen 52 keer in beeld.')).toBeVisible();
      await expect(page.getByText(/boeking/i)).toHaveCount(0);
    } finally {
      await api(`/rest/v1/restaurant_stats_daily?restaurant_id=eq.${a.id}`, { method: 'DELETE' });
    }
  });

  test('F026 controlestap toont vestiging, pagina, looptijd en bij een volle pagina het bod', async ({ page }) => {
    // The test project has no dish pages; the two page RPCs answer with one page so the screen can be checked.
    const a = o.restaurants[0];
    let full = false;
    const offer = () => [{ page_slug: 'ramen-utrecht', dish_name: 'Ramen', list_price_cents: 9900, topplek_price_cents: 19900, places_left: full ? 0 : 2, topplek_left: 1 }];
    await page.route(/rpc\/uitgelicht_page_offers/, r => r.fulfill({ json: offer() }));
    await page.route(/rpc\/uitgelicht_page_status/, r => r.fulfill({ json: { list_price_cents: 9900, open_bids: 0, my_bid: null, next_auction: null } }));
    await open(page, o, `/voor-restaurants/pakketten?pakket=uitgelicht&slug=${a.slug}`);
    await expect(page.getByRole('heading', { name: 'Uitgelicht', level: 1 })).toBeVisible();
    await expect(page.getByText(a.name).first()).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Pagina' })).toContainText('Ramen');
    const term = page.getByRole('combobox', { name: 'Looptijd' });
    await expect(page.getByRole('combobox', { name: 'Pagina' })).toBeVisible();
    if (await term.count()) {
      await expect(term).toHaveValue('6');
      await term.selectOption('1');
      await expect(page.getByText(/Korter dan 6 maanden/)).toBeVisible();
    }
    await expect(page.getByRole('button', { name: /Verder naar Stripe|Binnenkort/ })).toBeDisabled();
    await page.getByLabel('Ik heb de pagina en de kosten gecontroleerd.').check();
    full = true;
    await page.reload();
    await expect(term).toBeVisible();
    if (await term.count()) await term.selectOption('1');
    await expect(page.getByText(/Vol · Minimumbod/)).toBeVisible();
    await expect(page.getByLabel(/Je bod in euro/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bod plaatsen' })).toBeVisible();
  });
});
