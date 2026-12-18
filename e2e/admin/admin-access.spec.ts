// Rights, search terms, history, focus, loading and error states, and widths, against the local stand-in.
import { test, expect, type Page } from '@playwright/test';

const MOCK = 'http://127.0.0.1:54398';
const section = (p: Page) => p.locator('main[data-admin-section]');
test.beforeEach(async ({ page }) => { await page.request.post(MOCK + '/__reset'); });

test.describe('Rechten', () => {
  test('uitgelogd: beheer stuurt naar inloggen, ook via een oude link', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    for (const url of ['/admin', '/admin?section=roles', '/admin/systeem/rollen']) {
      await page.goto(url);
      await expect(page).toHaveURL(/\/login/);
    }
    await ctx.close();
  });
  test('sessie verloren tijdens gebruik: na herladen geen beheergegevens meer', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    await expect(section(page)).toBeVisible();
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sb-')).forEach((k) => localStorage.removeItem(k)));
    await page.reload();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText('Osteria Limoen')).toHaveCount(0);
  });
  test('geen beheerder: toegang geweigerd, geen menu, geen gegevens, ook niet via directe link of oude naam', async ({ page }) => {
    await page.request.post(MOCK + '/__role?admin=0');
    const reads: string[] = [];
    page.on('request', (r) => { if (r.url().startsWith(MOCK + '/rest/v1/') && !r.url().includes('/rpc/has_role')) reads.push(r.url()); });
    for (const url of ['/admin', '/admin/systeem/rollen', '/admin?section=featured-slots', '/admin/restaurants']) {
      await page.goto(url);
      await expect(page.getByText('Toegang geweigerd')).toBeVisible();
      await expect(page.locator('main[data-admin-section]')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Alle functies' })).toHaveCount(0);
    }
    expect(reads.filter((u) => /admin_|restaurant_claims|contact_messages|user_roles/.test(u))).toEqual([]);
  });
});

test.describe('Zoeken op termen', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });
  const terms: [string, string][] = [['website', 'missing-website'], ['coordinaten', 'geocode'], ['API bescherming', 'rate-limits'], ['inbox', 'post'], ['claim-funnel', 'claim-analytics']];
  for (const [term, id] of terms) {
    test(term, async ({ page }) => {
      await page.goto('/admin');
      await page.getByRole('button', { name: 'Alle functies', exact: true }).first().click();
      await page.getByRole('combobox', { name: 'Zoek een functie' }).fill(term);
      const hit = page.getByRole('listbox', { name: 'Gevonden functies' }).locator(`[data-function-id="${id}"]`);
      await expect(hit).toBeVisible();
    });
  }
  test('verwijderde codes staan niet in het menu, ook niet via oude naam', async ({ page }) => {
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Alle functies', exact: true }).first().click();
    for (const term of ['bulk-import', 'google-enrich', 'featured-slots', 'sponsored', 'CSV importeren', 'Google verrijken']) {
      await page.getByRole('combobox', { name: 'Zoek een functie' }).fill(term);
      for (const id of ['bulk-import', 'google-enrich', 'featured-slots', 'sponsored']) {
        await expect(page.locator(`[data-function-id="${id}"]`)).toHaveCount(0);
      }
    }
  });
});

test.describe('Geschiedenis en focus', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });
  test('terug en vooruit in de browser volgen de beheerpagina’s', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    await page.locator('.dl-aside').getByRole('button', { name: /^Restaurants/ }).click();
    await expect(section(page)).toHaveAttribute('data-admin-section', 'restaurants');
    await page.locator('.dl-aside').getByRole('button', { name: /^Omzet/ }).click();
    await expect(section(page)).toHaveAttribute('data-admin-section', 'package-orders');
    await page.goBack();
    await expect(section(page)).toHaveAttribute('data-admin-section', 'restaurants');
    await page.goBack();
    await expect(section(page)).toHaveAttribute('data-admin-section', 'claims');
    await page.goForward();
    await expect(section(page)).toHaveAttribute('data-admin-section', 'restaurants');
  });
  test('na een dialoog keert de focus terug en werken J en K weer', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    const trigger = page.getByRole('button', { name: 'Website aanvullen' });
    await trigger.click();
    await expect(page.getByRole('dialog', { name: 'Website aanvullen' })).toBeVisible();
    await page.keyboard.press('j');
    await expect(page).toHaveURL(/claims$/);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await page.keyboard.press('j');
    await expect(page).toHaveURL(/contactberichten$/);
    await page.keyboard.press('k');
    await expect(page).toHaveURL(/claims$/);
  });
  test('een opgeslagen pagina per groep, maar een directe link wint', async ({ page }) => {
    await page.goto('/admin/datakwaliteit/coordinaten');
    await page.locator('.dl-aside').getByRole('button', { name: /^Vandaag/ }).click();
    await page.locator('.dl-aside').getByRole('button', { name: /^Datakwaliteit/ }).click();
    await expect(section(page)).toHaveAttribute('data-admin-section', 'geocode');
    await page.goto('/admin/datakwaliteit');
    await expect(section(page)).toHaveAttribute('data-admin-section', 'kwaliteit');
  });
});

test.describe('Laden, fout en leeg', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });
  test('Vandaag toont laden bij een trage aanvraag', async ({ page }) => {
    await page.request.post(MOCK + '/__delay?ms=2500');
    await page.goto('/admin/vandaag/claims');
    await expect(page.getByText('Gegevens laden…').first()).toBeVisible();
    await expect(page.getByText('Osteria Limoen')).toBeVisible({ timeout: 15_000 });
  });
  test('Vandaag toont een fout met opnieuw proberen', async ({ page }) => {
    for (const t of ['admin_queue_snapshot', 'restaurant_claims', 'claim_requests', 'contact_messages']) await page.request.post(MOCK + '/__fail?always=1&table=' + t);
    await page.goto('/admin/vandaag');
    await expect(page.getByRole('alert').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Opnieuw proberen' }).first()).toBeVisible();
  });
  test('Restaurants toont een fout als de lijst niet laadt', async ({ page }) => {
    await page.request.post(MOCK + '/__fail?always=1&table=restaurants');
    await page.goto('/admin/restaurants');
    await expect(page.getByRole('alert').first()).toBeVisible({ timeout: 15_000 });
  });
  test('lege zoekopdracht in Restaurants toont leeg en wis filters', async ({ page }) => {
    await page.goto('/admin/restaurants?q=zzzonbekend');
    await expect(page.getByText(/Geen restaurants/)).toBeVisible();
    await page.getByRole('button', { name: 'Wis filters' }).click();
    await expect(page).toHaveURL(/\/admin\/restaurants$/);
  });
});

test.describe('Breedtes zonder horizontale overloop', () => {
  const pages = ['/admin/vandaag/claims', '/admin/restaurants', '/admin/datakwaliteit', '/admin/berichten', '/admin/berichten/postvak', '/admin/restaurants/00000001-0000-4000-8000-000000000001/overzicht', '/admin/omzet/bestellingen', '/admin/inzichten', '/admin/catalogus'];
  for (const width of [320, 430, 768, 1024, 1280]) {
    test(width + ' px', async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const url of pages) {
        await page.goto(url);
        await expect(section(page)).toBeVisible();
        await expect(page.getByText('Pagina niet gevonden')).toHaveCount(0);
        await page.waitForLoadState('networkidle');
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over, url + ' loopt ' + over + ' px over').toBeLessThanOrEqual(1);
      }
      const menu = page.locator('.dl-header').getByRole('button', { name: 'Alle functies' });
      if (width <= 1120) await expect(menu).toBeVisible(); else await expect(menu).toBeHidden();
    });
  }
});
