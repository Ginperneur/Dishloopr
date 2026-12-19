import { test, expect } from '@playwright/test';
import { api, colleague, owner, open, type Owner } from './fixture';

// Team access (20261219110000) on the test project: the Pro owner invites, the colleague signs in with
// that email and works on the page and reviews, owner-only screens stay closed, and access stops with Pro.
const { TEST_SUPABASE_URL: url = '', TEST_SUPABASE_ANON_KEY: anon = '' } = process.env;
const as = (who: Owner, path: string, init: RequestInit = {}) => fetch(url + path, {
  ...init, headers: { apikey: anon, authorization: `Bearer ${(who.session as { access_token: string }).access_token}`, 'content-type': 'application/json', prefer: 'return=representation', ...init.headers },
});

test.describe('Teamtoegang', () => {
  let o: Owner; let free: Owner; let c: Owner & { email: string };
  let original: { phone: string | null } = { phone: null };
  test.beforeAll(async () => {
    o = await owner({ pro: true, reviews: [['Mila de Wit', 4, 'Lekkere pasta, wel even wachten.']] });
    free = await owner({ pro: false });
    c = await colleague();
    [original] = await api(`/rest/v1/restaurants?select=phone&id=eq.${o.restaurants[0].id}`);
  });
  test.afterAll(async () => {
    // Every step on its own, so one failure never leaves a borrowed restaurant claimed.
    const steps = [
      () => api(`/rest/v1/restaurant_team_members?restaurant_id=in.(${o.restaurants[0].id},${free.restaurants[0].id})`, { method: 'DELETE' }),
      () => api(`/rest/v1/restaurants?id=eq.${o.restaurants[0].id}`, { method: 'PATCH', body: JSON.stringify({ phone: original.phone }) }),
      () => c.teardown(), () => o.teardown(), () => free.teardown(),
    ];
    for (const step of steps) await step().catch(e => console.error('opruimen', e));
  });

  test('zonder Pro weigert de database een uitnodiging', async () => {
    const res = await as(free, '/rest/v1/restaurant_team_members', { method: 'POST', body: JSON.stringify({ restaurant_id: free.restaurants[0].id, invited_email: c.email, invited_by: free.userId }) });
    expect(res.ok).toBe(false);
    expect(await res.text()).toContain('team_requires_pro');
  });

  test('eigenaar nodigt uit, collega logt in en werkt mee, eigenaarszaken blijven dicht, Pro stopt', async ({ page, browser }) => {
    const rid = o.restaurants[0].id;
    // A browser cannot skip the invitation: status and account are reset by the guard.
    const forged = await as(o, '/rest/v1/restaurant_team_members', { method: 'POST', body: JSON.stringify({ restaurant_id: rid, invited_email: 'iemand@test.example', invited_by: o.userId, status: 'accepted', user_id: c.userId }) });
    const [row] = await forged.json();
    expect([row.status, row.user_id]).toEqual(['pending', null]);
    await api(`/rest/v1/restaurant_team_members?id=eq.${row.id}`, { method: 'DELETE' });

    await open(page, o, '/eigenaar/team');
    await page.getByPlaceholder('naam@restaurant.nl').fill(c.email);
    await page.getByRole('button', { name: 'Uitnodigen' }).click();
    await expect(page.getByText(c.email)).toBeVisible();
    await expect(page.getByText('Uitnodiging open')).toBeVisible();
    const mail = page.getByText(/Uitnodiging verstuurd|mail kon niet worden verstuurd/);
    await expect(mail).toBeVisible();
    test.info().annotations.push({ type: 'mail', description: (await mail.textContent()) ?? '' });
    const [inv] = await api(`/rest/v1/restaurant_team_members?select=status,user_id,role&restaurant_id=eq.${rid}&invited_email=eq.${encodeURIComponent(c.email)}`);
    expect(inv).toEqual({ status: 'pending', user_id: null, role: 'manager' });

    // The colleague signs in: the invitation is linked and the restaurant is in the dashboard.
    const cp = await (await browser.newContext()).newPage();
    await open(cp, c, '/eigenaar/vandaag');
    await expect(cp.locator('.chooser').first()).toContainText(o.restaurants[0].name);
    await expect(cp.getByText('Teamlid', { exact: true }).first()).toBeVisible();
    await expect(cp.getByRole('navigation', { name: 'Hoofdnavigatie' }).getByText('Zichtbaarheid')).toHaveCount(0);
    expect((await api(`/rest/v1/restaurant_team_members?select=status,user_id&restaurant_id=eq.${rid}&invited_email=eq.${encodeURIComponent(c.email)}`))[0])
      .toEqual({ status: 'accepted', user_id: c.userId });
    await cp.goto('/eigenaar/team');
    await expect(cp.getByText('Dit beheert de eigenaar')).toBeVisible();
    await cp.goto('/eigenaar/pagina');
    await expect(cp.getByText('Tik op de ster bij de gerechten waarvoor gasten bij je komen, tot 5.')).toBeVisible();
    const all = await api(`/rest/v1/restaurant_dishes?select=id&restaurant_id=eq.${rid}`);
    expect((await (await as(c, `/rest/v1/restaurant_dishes?select=id&restaurant_id=eq.${rid}`)).json()).length).toBe(all.length);

    // Content rights work; billing and the team stay with the owner.
    const desc = await as(c, `/rest/v1/restaurants?id=eq.${rid}`, { method: 'PATCH', body: JSON.stringify({ phone: '+31 20 123 4567' }) });
    expect((await desc.json()).length).toBe(1);
    const [review] = await api(`/rest/v1/reviews?select=id&restaurant_id=eq.${rid}&limit=1`);
    const reply = await as(c, `/rest/v1/reviews?id=eq.${review.id}`, { method: 'PATCH', body: JSON.stringify({ owner_response: 'Dank je wel, Mila!', owner_response_at: new Date().toISOString() }) });
    expect((await reply.json())[0]?.owner_response).toBe('Dank je wel, Mila!');
    const hours = await as(c, '/rest/v1/rpc/set_restaurant_opening_hours', { method: 'POST', body: JSON.stringify({ p_restaurant_id: rid, p_hours: { mon: 'gesloten', tue: '11:00 - 22:00', wed: '11:00 - 22:00', thu: '11:00 - 22:00', fri: '11:00 - 23:00', sat: '11:00 - 23:00', sun: 'gesloten' } }) });
    expect(hours.ok, 'openingstijden').toBe(true);
    const invite = await as(c, '/rest/v1/restaurant_team_members', { method: 'POST', body: JSON.stringify({ restaurant_id: rid, invited_email: 'nog-iemand@test.example', invited_by: c.userId }) });
    expect(invite.ok, 'teamlid nodigt niet uit').toBe(false);
    expect(await (await as(c, `/rest/v1/package_orders?select=id&restaurant_id=eq.${rid}`)).json()).toEqual([]);

    // Pro ends: access ends with it, in the database and in the dashboard.
    await api(`/rest/v1/restaurants?id=eq.${rid}`, { method: 'PATCH', body: JSON.stringify({ owner_pro_override: false, owner_tier: 'basic' }) });
    const after = await as(c, `/rest/v1/restaurants?id=eq.${rid}`, { method: 'PATCH', body: JSON.stringify({ phone: '+31 20 000 0000' }) });
    expect(await after.json()).toEqual([]);
    await cp.goto('/eigenaar/vandaag');
    await expect(cp.getByRole('heading', { name: 'Nog geen restaurant' })).toBeVisible();
    await expect(cp.getByText(o.restaurants[0].name)).toHaveCount(0);
    await cp.context().close();
  });
});
