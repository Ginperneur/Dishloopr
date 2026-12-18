import { test, expect } from '@playwright/test';
import { api, owner, open, type Owner } from './fixture';

// Public owner pages at the handover widths, light and dark: no horizontal scroll, one h1,
// screenshots for the side-by-side with the mockup. Signed in as a user without a restaurant,
// so the claim steps render instead of the login prompt.
const WIDTHS = (process.env.WIDTHS ?? '1440,390').split(',').map(Number);
let o: Owner;
let slug = '';
test.beforeAll(async () => {
  o = await owner({ count: 0 });
  [{ slug }] = await api('/rest/v1/restaurants?select=slug&is_active=eq.true&claimed_by_owner_id=is.null&order=id&limit=1');
});
test.afterAll(async () => { await o?.teardown(); });

const pages = () => [
  ['uitnodiging', '/voor-restaurants/' + slug],
  ['claim', '/claim'],
  ['claim-zaak', '/claim/' + slug],
  ['pakketten', '/voor-restaurants/pakketten?slug=' + slug],
  ['bieden', '/voor-restaurants/plekken-en-bieden'],
  ['betaalde-plekken', '/betaalde-plekken'],
  ['aanmelden', '/add-restaurant'],
  ['afmelden', '/voor-restaurants/afmelden?slug=' + slug],
  ['bedankt', '/voor-restaurants/bedankt'],
];

for (const w of WIDTHS) for (const dark of [false, true]) {
  test(`publieke pagina's op ${w}px ${dark ? 'donker' : 'licht'}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    for (const [name, path] of pages()) {
      await open(page, o, path, { dark });
      await expect(page.locator('.eig h1').first(), name).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('.eig .publichead'), name + ' gebruikt de publieke kop').toBeVisible();
      await page.waitForTimeout(700);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `horizontale overloop op ${name}`).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `test-results/eigenaar/app/pub-${name}-${w}${dark ? '-donker' : ''}.png`, fullPage: true });
    }
    expect(errors, 'paginafouten').toEqual([]);
  });
}
