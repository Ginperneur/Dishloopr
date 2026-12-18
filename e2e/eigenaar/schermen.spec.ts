import { test, expect } from '@playwright/test';
import { owner, open, type Owner } from './fixture';

// Screenshots of every main place at the five widths of the handover, light and dark, for the
// side-by-side comparison with the mockup. Data: a verified owner with the mockup's three reviews.
const REVIEWS: [string, number, string, string?][] = [
  ['Jade V.', 5, 'De bouillon was heerlijk vol van smaak. Kunnen we de volgende keer ook met zes mensen reserveren?'],
  ['Niels B.', 5, 'Wat een fijne plek aan het water. We komen graag terug!', 'Dank je wel voor je bezoek!'],
  ['Amina L.', 4, 'Vriendelijke bediening, ook toen het even druk was.', 'Dank je wel voor je bezoek!'],
];
const PLACES = ['vandaag', 'pagina', 'gasten', 'resultaat', 'zichtbaarheid', 'instellingen'];
const WIDTHS = (process.env.WIDTHS ?? '1440,390').split(',').map(Number);
let o: Owner;
test.beforeAll(async () => { o = await owner({ reviews: REVIEWS }); });
test.afterAll(async () => { await o?.teardown(); });

for (const w of WIDTHS) for (const dark of [false, true]) {
  test(`plekken op ${w}px ${dark ? 'donker' : 'licht'}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    for (const p of PLACES) {
      await open(page, o, '/eigenaar/' + p, { dark });
      await expect(page.locator('.eig main h1').first()).toBeVisible();
      await page.waitForTimeout(800);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `horizontale overloop op ${p}`).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `test-results/eigenaar/app/${p}-${w}${dark ? '-donker' : ''}.png`, fullPage: true });
    }
  });
}

for (const w of WIDTHS) for (const dark of [false, true]) {
  test(`landing op ${w}px ${dark ? 'donker' : 'licht'}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await open(page, o, '/voor-restaurants', { dark });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Laat je vinden op');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'horizontale overloop').toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/eigenaar/app/landing-${w}${dark ? '-donker' : ''}.png`, fullPage: true });
  });
}
