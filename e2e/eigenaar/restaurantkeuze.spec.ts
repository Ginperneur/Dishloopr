import { test, expect, type Page } from '@playwright/test';
import { api, owner, open, type Owner } from './fixture';

// The restaurant chosen under "Je restaurants" survives a reload and a direct link (found on production
// 20-12-2026); a stored restaurant that is no longer the user's falls back to the first. Test project only.
const chooser = (page: Page) => page.locator('.chooser').first();
async function pick(page: Page, name: string) {
  await chooser(page).click();
  await page.getByRole('dialog').getByRole('button', { name }).click();
  await expect(chooser(page)).toContainText(name);
}

test.describe('restaurantkeuze', () => {
  let o: Owner;
  test.beforeAll(async () => { o = await owner({ count: 2 }); });
  test.afterAll(async () => { await o?.teardown(); });

  test('het tweede restaurant blijft gekozen na herladen en een directe link', async ({ page }) => {
    const [a, b] = o.restaurants;
    await open(page, o, '/eigenaar/vandaag');
    await expect(chooser(page)).toContainText(a.name);
    await pick(page, b.name);
    await page.reload();
    await expect(chooser(page)).toContainText(b.name);
    await page.goto('/eigenaar/team');
    await expect(chooser(page)).toContainText(b.name);
  });

  test('een losgelaten restaurant valt terug op het eerste', async ({ page }) => {
    const [a, b] = o.restaurants;
    await open(page, o, '/eigenaar/vandaag');
    await pick(page, b.name);
    // Release the claim on b; the fixture teardown restores the original row afterwards.
    await api(`/rest/v1/restaurant_managers?restaurant_id=eq.${b.id}&user_id=eq.${o.userId}`, { method: 'DELETE' });
    await api(`/rest/v1/restaurants?id=eq.${b.id}`, { method: 'PATCH', body: JSON.stringify({ claimed_by_owner_id: null, claim_status: 'unclaimed' }) });
    await page.reload();
    await expect(chooser(page)).toContainText(a.name);
    await expect(chooser(page)).not.toContainText(b.name);
  });
});
