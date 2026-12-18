// Behaviour of the rebuilt admin against the local Supabase stand-in. Every write is read back
// from the stand-in's log, so a test proves what the browser asked the server to do.
import { test, expect, type Page } from '@playwright/test';

const MOCK = 'http://127.0.0.1:54398';
type Entry = { method: string; kind: string; name: string; query?: string; body?: Record<string, unknown> };
const writes = async (p: Page): Promise<Entry[]> => (await p.request.get(MOCK + '/__log')).json();
const failNext = (p: Page, table: string) => p.request.post(MOCK + '/__fail?table=' + table);
const section = (p: Page) => p.locator('main[data-admin-section]');

test.use({ viewport: { width: 1440, height: 1000 } });
test.beforeEach(async ({ page }) => { await page.request.post(MOCK + '/__reset'); });

test.describe('Oude links', () => {
  const cases: [string, string, string][] = [
    ['?section=claims', '/admin/vandaag/claims', 'claims'],
    ['?section=today&open=outreach', '/admin/vandaag/antwoorden', 'antwoord'],
    ['?section=today&open=package-orders', '/admin/vandaag/menuservice', 'service'],
    ['?section=today&open=empty-dishes', '/admin/vandaag/menu-ontbreekt', 'ontbreekt'],
    ['?section=dish-screening', '/admin/vandaag/gerechtsuggesties', 'dish-approval'],
    ['?section=search-log', '/admin/inzichten/zoekopdrachten', 'search-analytics'],
    ['?section=bulk-import', '/admin/vandaag/gevonden-restaurants', 'discovery'],
    ['?section=google-enrich', '/admin/datakwaliteit', 'kwaliteit'],
    ['?section=featured-slots', '/admin/omzet/bestellingen', 'package-orders'],
    ['?section=sponsored', '/admin/omzet/archief-oude-producten', 'revenue'],
    ['?section=system', '/admin/systeem/instellingen', 'settings'],
    ['?section=bestaat-niet', '/admin/vandaag', 'today'],
  ];
  for (const [query, path, id] of cases) {
    test(query, async ({ page }) => {
      await page.goto('/admin' + query);
      await expect(page).toHaveURL(new RegExp(path.replace(/\//g, '\\/') + '$'));
      await expect(section(page)).toHaveAttribute('data-admin-section', id);
    });
  }
  test('filterparameters blijven staan en een directe link wint', async ({ page }) => {
    await page.goto('/admin?section=restaurants&f=geen-website');
    await expect(page).toHaveURL(/\/admin\/restaurants\?f=geen-website$/);
    await expect(page.getByRole('button', { name: /Zonder website/ })).toHaveAttribute('aria-pressed', 'true');
  });
  test('onbekend pad toont een foutmelding', async ({ page }) => {
    await page.goto('/admin/bestaat/niet');
    await expect(page.getByText('Pagina niet gevonden')).toBeVisible();
  });
});

test.describe('Claims', () => {
  test('bewijsstuk goedkeuren gaat via verify-claim', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    const first = page.locator('.claim.opened');
    await expect(first).toContainText('Osteria Limoen');
    await expect(first.getByText('Bewijs van eigendom')).toBeVisible();
    await first.getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText('Claim goedgekeurd')).toBeVisible();
    const call = (await writes(page)).find((w) => w.kind === 'function');
    expect(call).toMatchObject({ name: 'verify-claim', body: { action: 'admin_approve' } });
  });
  test('afwijzen vraagt een reden en stuurt die mee', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    await page.locator('.claim.opened').getByRole('button', { name: 'Afwijzen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Aanvraag afwijzen' });
    await expect(dialog.getByRole('button', { name: 'Afwijzen' })).toBeDisabled();
    await dialog.getByLabel('Reden voor afwijzing').fill('Document hoort bij een ander bedrijf');
    await dialog.getByRole('button', { name: 'Afwijzen' }).click();
    await expect(page.getByText('Aanvraag afgewezen')).toBeVisible();
    const call = (await writes(page)).find((w) => w.kind === 'function');
    expect(call?.body).toMatchObject({ action: 'admin_reject', reason: 'Document hoort bij een ander bedrijf' });
  });
  test('alleen oude verzoeken zijn selecteerbaar; een gedeeltelijke fout wordt per item gemeld', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    await expect(page.locator('.claim .tick')).toHaveCount(2);
    await failNext(page, 'claim_requests');
    await page.getByLabel('Alle selecteerbare verzoeken').check();
    await page.getByRole('button', { name: 'Samen goedkeuren' }).click();
    await page.getByRole('dialog', { name: 'Selectie goedkeuren' }).getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText(/1 van 2 goedgekeurd\. Mislukt: /)).toBeVisible();
    const tables = (await writes(page)).filter((w) => w.kind === 'table').map((w) => w.name);
    expect(tables[0]).toBe('claim_requests');
    expect(tables).toContain('restaurant_managers');
  });
  test('meer acties bij verificatie vergrendelt het restaurant', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    await page.getByRole('button', { name: 'Beoordeel Koffiekompas' }).click();
    await page.getByRole('button', { name: 'Meer acties' }).click();
    await page.getByRole('dialog', { name: 'Verificatie beheren' }).getByRole('button', { name: 'Vergrendelen' }).click();
    await expect(page.getByText('Verificatie bijgewerkt')).toBeVisible();
    const w = (await writes(page)).filter((x) => x.kind === 'table');
    expect(w[0]).toMatchObject({ method: 'PATCH', name: 'restaurants', body: { claim_status: 'locked' } });
    expect(w.map((x) => x.name)).toContain('claim_activity_logs');
  });
});

test.describe('Contact', () => {
  test('antwoorden opent alleen mail, afhandelen zet status en tijdstip', async ({ page }) => {
    await page.goto('/admin/vandaag/contactberichten');
    const first = page.locator('article.item').first();
    await expect(first.getByRole('link', { name: 'Antwoorden' })).toHaveAttribute('href', /^mailto:fleur@/);
    expect(await writes(page)).toEqual([]);
    await first.getByLabel('Interne notitie').fill('Link gecontroleerd');
    await first.getByRole('button', { name: 'Afhandelen' }).click();
    await expect(page.getByText('Contactbericht afgehandeld')).toBeVisible();
    const handled = (await writes(page)).find((w) => w.name === 'contact_messages' && (w.body as { status?: string })?.status);
    expect(handled?.body).toMatchObject({ status: 'afgehandeld', admin_notes: 'Link gecontroleerd' });
    expect(String(handled?.body?.handled_at)).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(handled?.query).toContain('id=eq.');
    // Independent session after reload: the handled message is gone, the other two remain open.
    const fresh = await page.context().browser()!.newPage({ storageState: 'e2e/admin/auth-state.json' });
    await fresh.goto('/admin/vandaag/contactberichten');
    await expect(fresh.locator('article.item')).toHaveCount(2);
    await expect(fresh.getByText('Reserveringslink al aangepast')).toHaveCount(0);
    await fresh.close();
  });
  test('na het laatste bericht gaat Vandaag door naar de volgende wachtrij', async ({ page }) => {
    await page.goto('/admin/vandaag/contactberichten');
    for (let i = 0; i < 3; i++) await page.locator('article.item').first().getByRole('button', { name: 'Afhandelen' }).click().then(() => page.waitForTimeout(400));
    await expect(page.getByText(/Contactberichten is leeg · Verder met /)).toBeVisible();
    await expect(page).not.toHaveURL(/contactberichten$/);
  });
  test('bij een opslagfout blijft het bericht open en de notitie staan', async ({ page }) => {
    await page.goto('/admin/vandaag/contactberichten');
    const first = page.locator('article.item').first();
    await first.getByLabel('Interne notitie').fill('Niet kwijtraken');
    await page.keyboard.press('Tab');
    await expect.poll(async () => (await writes(page)).length).toBe(1);
    await failNext(page, 'contact_messages');
    await first.getByRole('button', { name: 'Afhandelen' }).click();
    await expect(page.getByText(/Opslaan mislukt/)).toBeVisible();
    await expect(page.locator('article.item')).toHaveCount(3);
    await expect(first.getByLabel('Interne notitie')).toHaveValue('Niet kwijtraken');
  });
});

test.describe('Website aanvullen', () => {
  test('alleen handmatige invoer, foute link geweigerd, goede link op één restaurant', async ({ page }) => {
    await page.goto('/admin/vandaag');
    await page.getByRole('button', { name: 'Website aanvullen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Website aanvullen' });
    const field = dialog.getByLabel('Website', { exact: true });
    await expect(field).toHaveValue('');
    await field.fill('geen link');
    await dialog.getByRole('button', { name: 'Opslaan' }).click();
    expect((await writes(page)).filter((w) => w.name === 'restaurants')).toEqual([]);
    await field.fill('https://voorbeeld-restaurant.nl');
    await dialog.getByRole('button', { name: 'Opslaan' }).click();
    await expect(page.getByText(/Website opgeslagen voor/)).toBeVisible();
    const w = (await writes(page)).filter((x) => x.name === 'restaurants');
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ method: 'PATCH', body: { website_url: 'https://voorbeeld-restaurant.nl' } });
    expect(w[0].query).toMatch(/id=eq\.[0-9a-f-]{36}/);
    expect(w[0].query).toContain('website_url=is.null');
    expect((await writes(page)).some((x) => x.kind === 'function')).toBe(false);
    // After reload the filter count for "Zonder website" drops by exactly one.
    await page.goto('/admin/restaurants?f=geen-website');
    await expect(page.getByRole('button', { name: /Zonder website/ })).toContainText('45');
  });
});

test.describe('Restaurants en detail', () => {
  test('detail heeft een vaste link per tab en terug herstelt filters, pagina en positie', async ({ page }) => {
    await page.goto('/admin/restaurants?f=zichtbaar&page=2');
    await expect(page.getByText(/51 t\/m/)).toBeVisible();
    const row = page.locator('table.tbl tbody tr').nth(30);
    await row.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    const name = (await row.locator('.place b').textContent())!;
    await row.locator('.place').click();
    await expect(page).toHaveURL(/\/admin\/restaurants\/[0-9a-f-]{36}\/overzicht$/);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await page.getByRole('tab', { name: 'Menu en gerechten' }).click();
    await expect(page).toHaveURL(/\/menu$/);
    await page.reload();
    await expect(page.getByRole('tab', { name: 'Menu en gerechten' })).toHaveAttribute('aria-selected', 'true');
    await page.goto('/admin/restaurants?f=zichtbaar&page=2');
    await row.locator('.place').click();
    await page.locator('main').getByRole('button', { name: 'Restaurants', exact: true }).first().click();
    await expect(page).toHaveURL(/\/admin\/restaurants\?f=zichtbaar&page=2$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(y - 40);
  });
  test('een ongeldige ID toont een fout', async ({ page }) => {
    await page.goto('/admin/restaurants/bestaat-niet/overzicht');
    await expect(page.getByText('Restaurant niet gevonden')).toBeVisible();
  });
  test('verbergen via de vaste actiebalk gebruikt de serverfunctie', async ({ page }) => {
    await page.goto('/admin/restaurants');
    await page.locator('table.tbl tbody tr').first().locator('.place').click();
    await page.locator('.fixedactions').getByRole('button', { name: 'Verbergen' }).click();
    await expect(page.getByText('Verborgen', { exact: true }).first()).toBeVisible();
    const w = (await writes(page)).find((x) => x.kind === 'rpc');
    expect(w).toMatchObject({ name: 'admin_set_restaurants_hidden', body: { p_hidden: true } });
  });
  test('tegengestelde filters sluiten elkaar uit', async ({ page }) => {
    await page.goto('/admin/restaurants?f=zichtbaar');
    await page.getByRole('button', { name: /^Verborgen/ }).click();
    await expect(page).toHaveURL(/f=verborgen$/);
  });
});

test.describe('Toetsen en dialogen', () => {
  test('J en K werken niet tijdens typen of in een dialoog', async ({ page }) => {
    await page.goto('/admin/vandaag/contactberichten');
    await page.locator('article.item').first().getByLabel('Interne notitie').click();
    await page.keyboard.press('j');
    await expect(page).toHaveURL(/contactberichten$/);
    await page.locator('h1').click();
    await page.getByRole('button', { name: 'Alle functies', exact: true }).first().click();
    await page.keyboard.press('j');
    await expect(page).toHaveURL(/contactberichten$/);
    await page.keyboard.press('Escape');
    await page.keyboard.press('j');
    await expect(page).not.toHaveURL(/contactberichten$/);
  });
  test('nooit twee dialogen tegelijk, en dialogen staan binnen de beheeromgeving', async ({ page }) => {
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Alle functies', exact: true }).first().click();
    await expect(page.locator('.dl-admin [role=dialog]')).toHaveCount(1);
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(page.getByRole('dialog', { name: 'Zoeken' })).toBeVisible();
  });
  test('beheerstijlen lekken niet naar elementen buiten de beheeromgeving', async ({ page }) => {
    const probe = () => {
      const el = document.createElement('div');
      el.className = 'btn tag box head shell';
      el.innerHTML = '<header class="dl-header"></header><main class="dl-main"></main><h1>t</h1>';
      document.body.appendChild(el);
      const s = (x: Element) => { const c = getComputedStyle(x); return [c.padding, c.borderRadius, c.display, c.fontFamily, c.fontSize, c.background].join('|'); };
      const out = [el, ...el.children].map(s).join('#');
      el.remove();
      return out;
    };
    await page.goto('/');
    const before = await page.evaluate(probe);
    await page.goto('/admin');
    await expect(section(page)).toBeVisible();
    expect(await page.evaluate(probe)).toEqual(before);
  });
});

test.describe('Groepspagina’s', () => {
  test('kale groepslinks openen de startpagina van de groep', async ({ page }) => {
    for (const [url, id] of [['/admin/omzet', 'package-orders'], ['/admin/inzichten', 'kpi'], ['/admin/systeem', 'settings']]) {
      await page.goto(url);
      await expect(section(page)).toHaveAttribute('data-admin-section', id);
    }
  });
  test('Inzichten toont echte cijfers en Kerncijfers opent het volledige dashboard', async ({ page }) => {
    await page.goto('/admin/inzichten');
    const cards = page.locator('.cards .measure');
    await expect(cards.nth(0)).toContainText('99');
    await expect(cards.nth(1)).toContainText('12');
    await cards.nth(0).click();
    await expect(page.getByRole('dialog', { name: 'Kerncijfers' })).toBeVisible();
  });
  test('Campagnes tonen alleen verzendcijfers die een bron hebben', async ({ page }) => {
    await page.goto('/admin/berichten');
    const rows = page.locator('table.tbl tbody tr');
    await expect(rows.nth(0)).toContainText('2');
    await expect(rows.nth(1)).toContainText('Niet geteld');
    await expect(rows.nth(2)).toContainText('150');
  });
  test('Omzet toont bestellingen uit package_orders met juiste status', async ({ page }) => {
    await page.goto('/admin/omzet/bestellingen');
    await expect(page.locator('table.tbl tbody tr')).toHaveCount(3);
    await expect(page.locator('table.tbl').getByText('Te leveren', { exact: true })).toHaveCount(2);
    await expect(page.getByText('besteld, niet ontvangen')).toBeVisible();
  });
});

