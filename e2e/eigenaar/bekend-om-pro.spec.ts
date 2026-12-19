import { test, expect } from '@playwright/test';
import { api, owner, open, type Owner } from './fixture';

// "Bekend om" with the limit trigger (20261219100000) on the test project: a Pro owner keeps up to five
// stars, a free owner is held to one by the database too, and ending Pro leaves one.
const { TEST_SUPABASE_URL: url = '', TEST_SUPABASE_ANON_KEY: anon = '' } = process.env;

for (const pro of [true, false]) {
  test.describe(pro ? 'Bekend om met Pro' : 'Bekend om gratis', () => {
    let o: Owner;
    let before: { id: string; status: string; is_signature: boolean }[] = [];
    const sig = async () => (await api(`/rest/v1/restaurant_dishes?select=id&restaurant_id=eq.${o.restaurants[0].id}&is_signature=eq.true`)).map((x: { id: string }) => x.id);
    test.beforeAll(async () => {
      o = await owner({ pro });
      before = await api(`/rest/v1/restaurant_dishes?select=id,status,is_signature&restaurant_id=eq.${o.restaurants[0].id}&order=id`);
      if (before.length < 4) throw new Error('Te weinig gerechten in het testproject');
      await api(`/rest/v1/restaurant_dishes?restaurant_id=eq.${o.restaurants[0].id}`, { method: 'PATCH', body: JSON.stringify({ is_signature: false }) });
      for (const r of before.slice(0, 4)) await api(`/rest/v1/restaurant_dishes?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'verified_by_owner' }) });
    });
    test.afterAll(async () => {
      if (before.length) await api(`/rest/v1/restaurant_dishes?restaurant_id=eq.${o.restaurants[0].id}`, { method: 'PATCH', body: JSON.stringify({ is_signature: false }) });
      for (const r of before) await api(`/rest/v1/restaurant_dishes?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: r.status }) });
      for (const r of before.filter(x => x.is_signature)) await api(`/rest/v1/restaurant_dishes?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ is_signature: true }) });
      await o?.teardown();
    });

    if (pro) {
      test('Pro kiest drie gerechten, ze blijven na herladen, einde Pro laat er één over', async ({ page }) => {
        await open(page, o, '/eigenaar/pagina');
        const box = page.locator('.box', { hasText: 'Bekend om' }).first();
        await expect(box).toContainText('0 van 5');
        for (let i = 0; i < 3; i++) {
          await page.locator('.eig button.dish[aria-pressed=false]').first().click();
          await expect(page.locator('.eig button.dish[aria-pressed=true]')).toHaveCount(i + 1);
        }
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect.poll(async () => (await sig()).length).toBe(3);
        await page.reload();
        await expect(page.locator('.eig button.dish[aria-pressed=true]')).toHaveCount(3);
        await expect(box).toContainText('3 van 5');
        // Pro ends (as admin_set_restaurant_owner_pro and the subscription sync leave it): one star stays.
        await api(`/rest/v1/restaurants?id=eq.${o.restaurants[0].id}`, { method: 'PATCH', body: JSON.stringify({ owner_pro_override: false, owner_tier: 'basic' }) });
        await expect.poll(async () => (await sig()).length).toBe(1);
      });
    } else {
      test('gratis: de database weigert een tweede ster, ook buiten het scherm om', async () => {
        const token = (o.session as { access_token: string }).access_token;
        const patch = (id: string) => fetch(`${url}/rest/v1/restaurant_dishes?id=eq.${id}`, {
          method: 'PATCH', headers: { apikey: anon, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ is_signature: true }),
        });
        expect((await patch(before[0].id)).ok, 'eerste ster').toBe(true);
        const second = await patch(before[1].id);
        expect(second.ok, 'tweede ster geweigerd').toBe(false);
        expect(await second.text()).toContain('signature_limit:1');
        expect(await sig()).toEqual([before[0].id]);
      });
    }
  });
}
