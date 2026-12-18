// Proofs for the Vandaag queues against the isolated test project: the admin acts in the UI,
// the database (real RLS, triggers, database functions and edge functions) is checked afterwards.
// Extra rows use uid kinds 0x40 to 0x4f and are removed after every test.
import { test, expect, type Page } from '@playwright/test';
import { db, count, arrange, rpc, refill } from './echt';
import { tables, uid, wdAgo } from './mock-supabase.mjs';

const URL_ = process.env.TEST_SUPABASE_URL!;
const KEY = process.env.TEST_SUPABASE_SERVICE_KEY!;
const ANON = process.env.TEST_SUPABASE_ANON_KEY!;
if (URL_.includes('uktafmxojymsojqewzuy')) throw new Error('Weigering: productie');

/** Remove this group's extra rows (service role, cleanup only). */
async function wipe(table: string, filter: string) {
  const res = await fetch(`${URL_}/rest/v1/${table}?${filter}`, { method: 'DELETE', headers: { apikey: KEY, authorization: `Bearer ${KEY}` } });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
}
/** What a visitor without an account can read (anon key, real RLS). */
async function asVisitor<T = Record<string, unknown>>(query: string): Promise<T[]> {
  const res = await fetch(`${URL_}/rest/v1/${query}`, { headers: { apikey: ANON, authorization: `Bearer ${ANON}` } });
  if (!res.ok) throw new Error(`${query}: ${res.status} ${await res.text()}`);
  return res.json();
}

const R = (i: number) => tables.restaurants[i] as { id: string; name: string; slug: string; city_id: string };
const ids = (kind: number, n: number) => Array.from({ length: n }, (_, i) => uid(kind, i + 1));
const K = { dish: 0x40, link: 0x41, conv: 0x42, msg: 0x43, edit: 0x44, tag: 0x45, event: 0x46, sugg: 0x47, disc: 0x48, legacy: 0x49 };

/** The number in the open queue's title and in its rail button. */
async function queueCount(page: Page, name: string) {
  const title = Number((await page.locator('.queue .boxhead .number').innerText()).replace(/\D/g, ''));
  const rail = Number((await page.locator('button.railbtn', { hasText: name }).locator('b').innerText()).replace(/\D/g, ''));
  return { title, rail };
}

test.beforeEach(async () => { await refill(); });

test.afterEach(async () => {
  await wipe('claim_requests', `id=in.(${ids(K.legacy, 30).join(',')})`);
  await wipe('restaurant_dishes', `id=in.(${ids(K.link, 10).join(',')})`);
  await wipe('dishes', `id=in.(${ids(K.dish, 10).join(',')})`);
  await wipe('support_messages', `id=in.(${ids(K.msg, 10).join(',')})`);
  await wipe('support_conversations', `id=in.(${ids(K.conv, 5).join(',')})`);
  await wipe('restaurant_pending_edits', `id=in.(${ids(K.edit, 5).join(',')})`);
  await wipe('restaurant_translations', `restaurant_id=in.(${R(1).id},${R(4).id})`);
  await wipe('restaurant_tag_requests', `id=in.(${ids(K.tag, 5).join(',')})`);
  await wipe('restaurant_events', `id=in.(${ids(K.event, 5).join(',')})`);
  await wipe('restaurant_suggestions', `id=in.(${ids(K.sugg, 5).join(',')})`);
  await wipe('restaurants', 'name=like.Proef*');
  await wipe('discovery_results', 'external_id=like.proef-*');
  await wipe('restaurants', 'overture_id=like.proef-*');
  await wipe('restaurant_optout_requests', 'email=like.*proef.example');
  await wipe('restaurant_contacts', 'email=like.*proef.example');
});

/* ------------------------------------------------------------------ claims */

test.describe('Claims (echte database)', () => {
  test('verificatie goedkeuren koppelt de eigenaar en de teller daalt, ook na herladen', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    await expect(page.locator('.claim')).toHaveCount(6);
    expect(await queueCount(page, 'Claims')).toEqual({ title: 6, rail: 6 });
    const row = page.locator('.claim', { hasText: R(5).name });
    await row.locator('button.place').click();
    await row.getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText('Claim goedgekeurd')).toBeVisible();

    const [c] = await db<{ status: string; reviewed_by: string }>(`restaurant_claims?id=eq.${uid(4, 4)}&select=status,reviewed_by`);
    expect(c.status).toBe('verified');
    const [r] = await db<{ claim_status: string; claimed_by_owner_id: string }>(`restaurants?id=eq.${R(5).id}&select=claim_status,claimed_by_owner_id`);
    expect(r).toEqual({ claim_status: 'verified_owner', claimed_by_owner_id: uid(3, 6) });
    expect(await count('restaurant_managers', `restaurant_id=eq.${R(5).id}&user_id=eq.${uid(3, 6)}&role=eq.primary_owner`)).toBe(1);
    expect(await count('user_roles', `user_id=eq.${uid(3, 6)}&role=eq.owner`)).toBe(1);
    expect(await count('claim_activity_logs', `claim_id=eq.${uid(4, 4)}&action_type=eq.VERIFY_CLAIM`)).toBe(1);

    await page.reload();
    await expect(page.locator('.claim')).toHaveCount(5);
    expect(await queueCount(page, 'Claims')).toEqual({ title: 5, rail: 5 });
  });

  test('oud verzoek afzonderlijk goedkeuren geeft de aanvrager toegang', async ({ page }) => {
    // Fixture uid(5,1): Noah van Laar asks for Nori aan de Kade. Start without the owner role (earlier runs may have left it).
    await wipe('user_roles', `user_id=eq.${uid(3, 2)}&role=eq.owner`);
    await wipe('restaurant_managers', `restaurant_id=eq.${R(1).id}&user_id=eq.${uid(3, 2)}`);
    await page.goto('/admin/vandaag/claims');
    const row = page.locator('.claim', { hasText: R(1).name });
    await row.locator('button.place').click();
    await expect(row).toContainText('Oud verzoek');
    await row.getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText('Claim goedgekeurd')).toBeVisible();

    const [c] = await db<{ status: string; reviewed_at: string | null }>(`claim_requests?id=eq.${uid(5, 1)}&select=status,reviewed_at`);
    expect(c.status).toBe('approved');
    expect(c.reviewed_at).toMatch(/^\d{4}-/);
    expect(await count('claim_requests', `id=eq.${uid(5, 2)}&status=eq.pending`)).toBe(1);
    const [r] = await db<{ claim_status: string; claimed_by_owner_id: string; is_active: boolean }>(`restaurants?id=eq.${R(1).id}&select=claim_status,claimed_by_owner_id,is_active`);
    expect(r).toEqual({ claim_status: 'verified_owner', claimed_by_owner_id: uid(3, 2), is_active: true });
    expect(await count('restaurant_managers', `restaurant_id=eq.${R(1).id}&user_id=eq.${uid(3, 2)}&role=eq.primary_owner`)).toBe(1);
    expect(await count('user_roles', `user_id=eq.${uid(3, 2)}&role=eq.owner`)).toBe(1);

    await page.reload();
    await expect(page.locator('.claim', { hasText: R(1).name })).toHaveCount(0);
    expect(await queueCount(page, 'Claims')).toEqual({ title: 5, rail: 5 });
  });

  test('vergrendelen blokkeert goedkeuren en blijft staan na herladen', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    const row = page.locator('.claim', { hasText: R(2).name });
    await row.locator('button.place').click();
    await row.getByRole('button', { name: 'Meer acties' }).click();
    await page.getByRole('dialog', { name: 'Verificatie beheren' }).getByRole('button', { name: 'Vergrendelen' }).click();
    await expect(page.getByText('Verificatie bijgewerkt')).toBeVisible();

    const [r] = await db<{ claim_status: string; claimed_by_owner_id: string | null }>(`restaurants?id=eq.${R(2).id}&select=claim_status,claimed_by_owner_id`);
    expect(r).toEqual({ claim_status: 'locked', claimed_by_owner_id: null });
    expect(await count('claim_activity_logs', `claim_id=eq.${uid(4, 2)}&action_type=eq.LOCK_RESTAURANT`)).toBe(1);

    await page.reload();
    const again = page.locator('.claim', { hasText: R(2).name });
    await again.locator('button.place').click();
    await expect(again.getByText('Vergrendeld')).toBeVisible();
    await expect(again.getByRole('button', { name: 'Goedkeuren' })).toHaveCount(0);
    expect(await queueCount(page, 'Claims')).toEqual({ title: 6, rail: 6 });
  });

  test('betwisten markeert het restaurant en houdt de claim apart', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    const row = page.locator('.claim', { hasText: R(2).name });
    await row.locator('button.place').click();
    await row.getByRole('button', { name: 'Meer acties' }).click();
    await page.getByRole('dialog', { name: 'Verificatie beheren' }).getByRole('button', { name: 'Als betwist markeren' }).click();
    await expect(page.getByText('Verificatie bijgewerkt')).toBeVisible();

    const [r] = await db<{ claim_status: string }>(`restaurants?id=eq.${R(2).id}&select=claim_status`);
    expect(r.claim_status).toBe('disputed');
    expect(await count('claim_activity_logs', `claim_id=eq.${uid(4, 2)}&action_type=eq.MARK_DISPUTED`)).toBe(1);

    await page.reload();
    const again = page.locator('.claim', { hasText: R(2).name });
    await again.locator('button.place').click();
    await expect(again.getByText('Betwist')).toBeVisible();
    await expect(again.getByRole('button', { name: 'Goedkeuren' })).toHaveCount(0);
  });

  test('groepsactie: hooguit 20 oude verzoeken, een fout per item laat de rest door', async ({ page }) => {
    // 21 extra old requests next to the 2 fixtures: 23 legacy, of which only the oldest 20 are selectable.
    await arrange('claim_requests', Array.from({ length: 21 }, (_, i) => ({
      id: uid(K.legacy, i + 1), user_id: uid(3, (i % 12) + 1), restaurant_id: R(30 + i).id, status: 'pending', created_at: wdAgo(4, 8, i),
    })));
    await page.goto('/admin/vandaag/claims');
    await expect(page.locator('.claim')).toHaveCount(4 + 23);
    await page.getByLabel('Alle selecteerbare verzoeken').check();
    await expect(page.locator('.bulk')).toContainText('20 geselecteerd');

    // The second oldest request fails at the network edge; the others must still be approved.
    const broken = uid(K.legacy, 2);
    await page.route(`**/rest/v1/claim_requests?id=eq.${broken}*`, (route) =>
      route.request().method() === 'PATCH' ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Testfout"}' }) : route.continue());
    await page.getByRole('button', { name: 'Samen goedkeuren' }).click();
    await page.getByRole('dialog', { name: 'Selectie goedkeuren' }).getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText(/19 van 20 goedgekeurd\. Mislukt: /)).toBeVisible({ timeout: 30_000 });

    const all = await db<{ id: string; status: string }>(`claim_requests?id=in.(${[...ids(K.legacy, 21), uid(5, 1), uid(5, 2)].join(',')})&select=id,status`);
    const approved = all.filter((c) => c.status === 'approved').map((c) => c.id);
    expect(approved).toHaveLength(19);
    expect(all.find((c) => c.id === broken)?.status).toBe('pending');
    // The two youngest legacy requests (beyond the 20) are untouched, as are the fixtures (younger still).
    expect(all.filter((c) => c.status === 'pending')).toHaveLength(4);
    const [r] = await db<{ claimed_by_owner_id: string }>(`restaurants?id=eq.${R(30).id}&select=claimed_by_owner_id`);
    expect(r.claimed_by_owner_id).toBe(uid(3, 1));

    await page.unroute('**/rest/v1/claim_requests*');
    await page.reload();
    await expect(page.locator('.claim')).toHaveCount(4 + 4);
    expect(await queueCount(page, 'Claims')).toEqual({ title: 8, rail: 8 });
  });
});

/* ------------------------------------------------------- gerechtsuggesties */

test.describe('Gerechtsuggesties (echte database en dish-screening)', () => {
  const dishes = [
    ['Tonkotsu ramen proef', 'tonkotsu-ramen-proef'],   // hero dish: approved by the check
    ['Pompoenstoof proef', 'pompoenstoof-proef'],       // clean but unknown: left for a human
    ['Bietentaartje proef', 'bietentaartje-proef'],
    ['Makreelrillette proef', 'makreelrillette-proef'],
    ['Privacy en cookies', 'privacy-en-cookies-proef'], // website text: rejected by the check
  ];
  test('controle, één restgeval handmatig en twee samen; koppeling en aantallen kloppen', async ({ page }) => {
    await arrange('dishes', dishes.map(([name, slug], i) => ({ id: uid(K.dish, i + 1), name, slug })));
    await arrange('restaurant_dishes', dishes.map((_, i) => ({
      id: uid(K.link, i + 1), restaurant_id: R(1).id, dish_id: uid(K.dish, i + 1), status: 'suggested', source: 'admin', created_at: wdAgo(3),
    })));
    await page.goto('/admin/vandaag/gerechtsuggesties');
    expect(await queueCount(page, 'Gerechtsuggesties')).toEqual({ title: 5, rail: 5 });
    await expect(page.getByRole('tab', { name: 'Voorgesteld (5)' })).toBeVisible();

    await page.getByRole('button', { name: 'Run screening' }).click();
    await expect(page.getByText(/Verwerkt: 5 \(✓ 1 \/ ✗ 1 \/ \? 3\)/)).toBeVisible({ timeout: 30_000 });
    const after = await db<{ id: string; status: string; screen_score: number | null }>(`restaurant_dishes?id=in.(${ids(K.link, 5).join(',')})&select=id,status,screen_score&order=id`);
    expect(after.map((r) => r.status)).toEqual(['approved_by_admin', 'needs_review', 'needs_review', 'needs_review', 'rejected']);
    const [hero] = await db<{ canonical_slug: string; course: string }>(`dishes?id=eq.${uid(K.dish, 1)}&select=canonical_slug,course`);
    expect(hero).toEqual({ canonical_slug: 'tonkotsu-ramen', course: 'hoofdgerecht' });
    await expect(page.getByText('3 koppelingen wachten op handmatige beoordeling.')).toBeVisible();

    // One leftover by hand, then the other two together.
    await page.getByRole('row', { name: /Pompoenstoof proef/ }).getByRole('button').first().click();
    await expect(page.getByText('Goedgekeurd', { exact: true })).toBeVisible();
    await expect(page.getByText('2 koppelingen wachten op handmatige beoordeling.')).toBeVisible();
    await page.getByRole('button', { name: 'Keur alle review ≥ 0.6 goed' }).click();
    await expect(page.getByText('2 koppelingen goedgekeurd')).toBeVisible();

    const final = await db<{ status: string; approved_at: string | null; dish_id: string; restaurant_id: string }>(`restaurant_dishes?id=in.(${ids(K.link, 5).join(',')})&select=status,approved_at,dish_id,restaurant_id&order=id`);
    expect(final.map((r) => r.status)).toEqual(['approved_by_admin', 'approved_by_admin', 'approved_by_admin', 'approved_by_admin', 'rejected']);
    expect(final.every((r) => r.restaurant_id === R(1).id)).toBe(true);
    expect(final.slice(0, 4).every((r) => r.approved_at)).toBe(true);
    const canon = await db<{ slug: string; canonical_slug: string | null; course: string | null }>(`dishes?id=in.(${ids(K.dish, 5).join(',')})&select=slug,canonical_slug,course&order=id`);
    expect(canon.slice(1, 4).map((d) => d.canonical_slug)).toEqual(['pompoenstoof-proef', 'bietentaartje-proef', 'makreelrillette-proef']);
    expect(canon[4].canonical_slug).toBeNull();
    expect(await count('restaurant_dishes', `restaurant_id=eq.${R(1).id}&status=eq.approved_by_admin`)).toBe(4);
    expect(await count('restaurant_dishes', 'status=in.(suggested,needs_review)')).toBe(0);

    await page.goto('/admin/vandaag/gerechtsuggesties');
    expect(await queueCount(page, 'Gerechtsuggesties')).toEqual({ title: 0, rail: 0 });
  });
});

/* ------------------------------------------------------------------ reviews */

test.describe('Reviews (echte database en RLS)', () => {
  test('publiceren en weigeren: zichtbaarheid voor bezoekers en de teller', async ({ page }) => {
    // Fixtures: four pending reviews on restaurants 7 to 10, reviewers Mila, Noah, Sofia, David.
    expect(await asVisitor(`reviews?id=in.(${uid(10, 2)},${uid(10, 3)})&select=id`)).toHaveLength(0);
    await page.goto('/admin/vandaag/reviews');
    expect(await queueCount(page, 'Reviews')).toEqual({ title: 4, rail: 4 });
    const card = (who: string) => page.locator('.legacy div.bg-card', { hasText: who }).filter({ has: page.getByText('Fijne lunch') });
    await expect(card('Noah van Laar')).toHaveCount(1);
    await card('Noah van Laar').getByRole('button').nth(0).click();
    await expect(page.getByText('Review goedgekeurd')).toBeVisible();
    await card('Sofia Winters').getByRole('button').nth(1).click();
    await expect(page.getByText('Review gemarkeerd')).toBeVisible();

    const rows = await db<{ id: string; status: string }>(`reviews?id=in.(${uid(10, 2)},${uid(10, 3)})&select=id,status&order=id`);
    expect(rows.map((r) => r.status)).toEqual(['published', 'flagged']);
    const seen = await asVisitor<{ id: string }>(`reviews?restaurant_id=in.(${R(7).id},${R(8).id})&select=id`);
    expect(seen.map((r) => r.id)).toEqual([uid(10, 2)]);

    await page.reload();
    expect(await queueCount(page, 'Reviews')).toEqual({ title: 2, rail: 2 });
    // There is no group action in this screen: no checkbox per review and no button for a selection.
    await expect(page.locator('.legacy').getByRole('checkbox')).toHaveCount(0);
  });
});

/* ----------------------------------------------------------- klantenservice */

test.describe('Klantenservice (echte database)', () => {
  test('overgedragen gesprek afhandelen: geschiedenis blijft, de rij wordt korter', async ({ page }) => {
    await arrange('support_conversations', [
      { id: uid(K.conv, 1), user_id: uid(3, 1), title: 'Proef: betaling dubbel afgeschreven', escalated: true, escalated_at: wdAgo(1), created_at: wdAgo(1), updated_at: wdAgo(1) },
      { id: uid(K.conv, 2), user_id: uid(3, 2), title: 'Proef: account kwijt', escalated: true, escalated_at: wdAgo(0), created_at: wdAgo(0), updated_at: wdAgo(0) },
    ]);
    await arrange('support_messages', [
      { id: uid(K.msg, 1), conversation_id: uid(K.conv, 1), role: 'user', content: 'Mijn abonnement is twee keer afgeschreven.', needs_human: false, created_at: wdAgo(1, 9, 1) },
      { id: uid(K.msg, 2), conversation_id: uid(K.conv, 1), role: 'assistant', content: 'Ik zet je door naar een medewerker.', needs_human: true, created_at: wdAgo(1, 9, 2) },
      { id: uid(K.msg, 3), conversation_id: uid(K.conv, 1), role: 'user', content: 'Dank je, ik wacht.', needs_human: false, created_at: wdAgo(1, 9, 3) },
    ]);
    await page.goto('/admin/vandaag/klantenservice');
    expect(await queueCount(page, 'Klantenservice')).toEqual({ title: 2, rail: 2 });
    await page.getByRole('button', { name: /Proef: betaling dubbel afgeschreven/ }).click();
    await expect(page.getByText('Mijn abonnement is twee keer afgeschreven.')).toBeVisible();
    await expect(page.getByText('Ik zet je door naar een medewerker.')).toBeVisible();
    await page.getByRole('button', { name: 'Markeer als afgehandeld' }).click();
    await expect(page.getByText('Gemarkeerd als afgehandeld')).toBeVisible();
    await expect(page.getByRole('button', { name: /Proef: betaling dubbel afgeschreven/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Proef: account kwijt/ })).toBeVisible();

    const [c] = await db<{ resolved_at: string | null; escalated: boolean }>(`support_conversations?id=eq.${uid(K.conv, 1)}&select=resolved_at,escalated`);
    expect(c.resolved_at).toMatch(/^\d{4}-/);
    expect(await count('support_messages', `conversation_id=eq.${uid(K.conv, 1)}`)).toBe(3);

    await page.reload();
    expect(await queueCount(page, 'Klantenservice')).toEqual({ title: 1, rail: 1 });
    await page.getByRole('tab', { name: 'Alles' }).click();
    await page.getByRole('button', { name: /Proef: betaling dubbel afgeschreven/ }).click();
    await expect(page.getByText('Dank je, ik wacht.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Markeer als afgehandeld' })).toHaveCount(0);
  });
});

/* -------------------------------------------------------------- wijzigingen */

test.describe('Wijzigingen (echte database en apply_pending_edit)', () => {
  test('naam doorvoeren en beschrijving afwijzen, beide gecontroleerd op het restaurant', async ({ page }) => {
    const newName = R(1).name + ' Haven';
    await arrange('restaurant_pending_edits', [
      { id: uid(K.edit, 1), restaurant_id: R(1).id, submitted_by: uid(3, 2), proposed_changes: { name: newName }, status: 'pending', review_notes: 'Naam wijkt af van KvK', created_at: wdAgo(2) },
      { id: uid(K.edit, 2), restaurant_id: R(4).id, submitted_by: uid(3, 5), proposed_changes: { description_nl: 'Proef: de beste peper van de stad, nu met gratis bezorging!' }, status: 'pending', review_notes: null, created_at: wdAgo(1) },
    ]);
    await page.goto('/admin/vandaag/wijzigingen');
    expect(await queueCount(page, 'Wijzigingen')).toEqual({ title: 2, rail: 2 });
    const nameCard = page.locator('.legacy div.bg-card', { hasText: 'Nieuwe naam:' });
    await expect(nameCard).toContainText(newName);
    await nameCard.getByRole('button', { name: 'Doorvoeren' }).click();
    await expect(page.getByText('Doorgevoerd')).toBeVisible();
    await page.locator('.legacy div.bg-card', { hasText: 'Nieuwe beschrijving:' }).getByRole('button', { name: 'Afwijzen' }).click();
    await expect(page.getByText('Afgewezen')).toBeVisible();

    const edits = await db<{ status: string; reviewed_by: string; reviewed_at: string }>(`restaurant_pending_edits?id=in.(${uid(K.edit, 1)},${uid(K.edit, 2)})&select=status,reviewed_by,reviewed_at&order=id`);
    expect(edits.map((e) => e.status)).toEqual(['approved', 'rejected']);
    expect(edits.every((e) => e.reviewed_by === '00000000-0000-4000-8000-000000000001' && e.reviewed_at)).toBe(true);
    const [a] = await db<{ name: string }>(`restaurants?id=eq.${R(1).id}&select=name`);
    expect(a.name).toBe(newName);
    const [b] = await db<{ name: string }>(`restaurants?id=eq.${R(4).id}&select=name`);
    expect(b.name).toBe(R(4).name);
    expect(await count('restaurant_translations', `restaurant_id=eq.${R(4).id}`)).toBe(0);

    await page.goto(`/admin/restaurants/${R(1).id}`);
    await expect(page.getByRole('main')).toContainText(newName);
  });
});

/* ----------------------------------------------------------- labelaanvragen */

test.describe('Labelaanvragen (echte database)', () => {
  test('keuken en sfeer goedkeuren, concept afwijzen; restaurant en rij kloppen', async ({ page }) => {
    await arrange('restaurant_tag_requests', [
      { id: uid(K.tag, 1), restaurant_id: R(1).id, requested_by: uid(3, 2), tag_type: 'cuisine', tag_value: 'Koreaans', note: null, status: 'pending', created_at: wdAgo(2) },
      { id: uid(K.tag, 2), restaurant_id: R(1).id, requested_by: uid(3, 2), tag_type: 'ambience', tag_value: 'Romantisch', note: null, status: 'pending', created_at: wdAgo(2) },
      { id: uid(K.tag, 3), restaurant_id: R(1).id, requested_by: uid(3, 2), tag_type: 'concept', tag_value: 'Streetfood', note: 'We doen ook afhaal', status: 'pending', created_at: wdAgo(1) },
    ]);
    await page.goto('/admin/vandaag/labelaanvragen');
    expect(await queueCount(page, 'Labelaanvragen')).toEqual({ title: 3, rail: 3 });
    const item = (v: string) => page.locator('.legacy div.border.rounded-lg:not(.bg-card)', { hasText: v });
    await item('Koreaans').getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText(`"Koreaans" toegevoegd aan ${R(1).name}`)).toBeVisible();
    await item('Romantisch').getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText(`"Romantisch" toegevoegd aan ${R(1).name}`)).toBeVisible();
    await item('Streetfood').getByPlaceholder('Reden bij afwijzen (optioneel)').fill('Geen streetfoodconcept');
    await item('Streetfood').getByRole('button', { name: 'Afwijzen' }).click();
    await expect(page.getByText('Aanvraag afgewezen')).toBeVisible();
    await expect(page.locator('.legacy div.border.rounded-lg:not(.bg-card)')).toHaveCount(0);

    const [r] = await db<{ cuisines: string[]; ambience_tags: string[]; concepts: string[] }>(`restaurants?id=eq.${R(1).id}&select=cuisines,ambience_tags,concepts`);
    expect(r.cuisines).toEqual(['Japans', 'Koreaans']);
    expect(r.ambience_tags).toEqual(['Gezellig', 'Romantisch']);
    expect(r.concepts).not.toContain('Streetfood');
    const reqs = await db<{ status: string; admin_notes: string | null; reviewed_by: string }>(`restaurant_tag_requests?id=in.(${ids(K.tag, 3).join(',')})&select=status,admin_notes,reviewed_by&order=id`);
    expect(reqs.map((x) => x.status)).toEqual(['approved', 'approved', 'rejected']);
    expect(reqs[2].admin_notes).toBe('Geen streetfoodconcept');
    expect(reqs.every((x) => x.reviewed_by === '00000000-0000-4000-8000-000000000001')).toBe(true);

    await page.goto('/admin/vandaag/labelaanvragen');
    expect(await queueCount(page, 'Labelaanvragen')).toEqual({ title: 0, rail: 0 });
  });
});

/* -------------------------------------------------------------- evenementen */

test.describe('Evenementen (echte database en RLS)', () => {
  test('één vrijgeven: alleen dat evenement is publiek zichtbaar', async ({ page, browser }) => {
    const soon = new Date(Date.now() + 7 * 86_400_000).toISOString();
    await arrange('restaurant_events', [
      { id: uid(K.event, 1), restaurant_id: R(7).id, title: 'Proef pubquiz', event_type: 'pubquiz', event_date: soon, is_active: true, promotion_status: 'unpaid', recurrence: 'none', created_at: wdAgo(1) },
      { id: uid(K.event, 2), restaurant_id: R(7).id, title: 'Proef proeverij', event_type: 'tasting', event_date: soon, is_active: true, promotion_status: 'unpaid', recurrence: 'none', created_at: wdAgo(0) },
    ]);
    await page.goto('/admin/vandaag/evenementen');
    expect(await queueCount(page, 'Evenementen')).toEqual({ title: 2, rail: 2 });
    await page.locator('.legacy div.border.rounded-lg:not(.bg-card)', { hasText: 'Proef pubquiz' }).getByRole('button', { name: 'Vrijgeven' }).click();
    await expect(page.getByText('Evenement vrijgegeven')).toBeVisible();
    // Rejecting is not offered: the screen only has Vrijgeven (and Intrekken once released).
    await expect(page.locator('.legacy div.border.rounded-lg:not(.bg-card)', { hasText: 'Proef proeverij' }).getByRole('button')).toHaveText(['Vrijgeven']);

    const ev = await db<{ promotion_status: string; released_by: string | null; released_at: string | null }>(`restaurant_events?id=in.(${uid(K.event, 1)},${uid(K.event, 2)})&select=promotion_status,released_by,released_at&order=id`);
    expect(ev[0]).toMatchObject({ promotion_status: 'comped', released_by: '00000000-0000-4000-8000-000000000001' });
    expect(ev[1]).toMatchObject({ promotion_status: 'unpaid', released_by: null });
    expect((await asVisitor<{ title: string }>(`restaurant_events?restaurant_id=eq.${R(7).id}&select=title`)).map((e) => e.title)).toEqual(['Proef pubquiz']);

    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const pub = await visitor.newPage();
    await pub.goto('/evenementen');
    await expect(pub.getByText('Proef pubquiz').first()).toBeVisible({ timeout: 20_000 });
    await expect(pub.getByText('Proef proeverij')).toHaveCount(0);
    await visitor.close();

    await page.reload();
    expect(await queueCount(page, 'Evenementen')).toEqual({ title: 1, rail: 1 });
  });
});

/* -------------------------------------------------------------- afmeldingen */

test.describe('Afmeldingen (echte database)', () => {
  test('afmelding en aanpasverzoek verwerken: uitsluiting blijft en het gekoppelde restaurant opent', async ({ page }) => {
    const mail = 'eigenaar@koffiekompas.proef.example';
    await arrange('restaurant_contacts', { restaurant_id: R(2).id, email: mail, bron: 'contact_finder' });
    const target = async () => (await db<{ mail_status: string }>(`outreach_targets?restaurant_id=eq.${R(2).id}&select=mail_status`))[0]?.mail_status;
    expect(await target()).toBe('mailbaar');
    // Both requests come in through the public opt-out form's database function.
    await rpc('request_restaurant_optout', { p_restaurant_slug: R(2).slug, p_restaurant_naam: R(2).name, p_website: null, p_email: mail, p_naam: 'Sofia Winters', p_soort: 'geen_mail', p_toelichting: 'Liever geen mail meer' });
    await rpc('request_restaurant_optout', { p_restaurant_slug: R(3).slug, p_restaurant_naam: R(3).name, p_website: null, p_email: 'david@bistrowalnoot.proef.example', p_naam: 'David Boswijk', p_soort: 'gegevens_aanpassen', p_toelichting: 'Ons telefoonnummer klopt niet' });
    expect(await target()).toBe('afgemeld');

    await page.goto('/admin/vandaag/afmeldingen');
    expect(await queueCount(page, 'Afmeldingen')).toEqual({ title: 2, rail: 2 });
    const card = (name: string) => page.locator('.legacy div.rounded-lg.border', { hasText: name }).filter({ hasText: 'Wat te doen' });
    await card(R(2).name).getByRole('button', { name: 'Afhandelen' }).click();
    await expect(page.getByText('Afgehandeld', { exact: true }).first()).toBeVisible();

    await card(R(3).name).getByRole('button', { name: 'Restaurant bewerken' }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/restaurants/${R(3).id}`));
    await expect(page.getByRole('main')).toContainText(R(3).name);
    await page.goBack();
    await card(R(3).name).getByRole('button', { name: 'Afhandelen' }).click();
    // The queue is now empty, so Vandaag moves on to the next queue with work.
    await expect(page.getByText(/Afmeldingen is leeg · Verder met /)).toBeVisible();

    const reqs = await db<{ restaurant_id: string; soort: string; status: string; afgehandeld_op: string | null }>('restaurant_optout_requests?email=like.*proef.example&select=restaurant_id,soort,status,afgehandeld_op&order=soort');
    expect(reqs).toHaveLength(2);
    expect(reqs.map((r) => [r.restaurant_id, r.soort, r.status])).toEqual([[R(2).id, 'geen_mail', 'afgehandeld'], [R(3).id, 'gegevens_aanpassen', 'afgehandeld']]);
    expect(reqs.every((r) => r.afgehandeld_op)).toBe(true);
    // Excluded from the next wave, also after handling.
    expect(await target()).toBe('afgemeld');
    const [k] = await db<{ afgemeld_op: string | null }>(`restaurant_contacts?restaurant_id=eq.${R(2).id}&select=afgemeld_op`);
    expect(k.afgemeld_op).toMatch(/^\d{4}-/);

    await page.goto('/admin/vandaag/afmeldingen');
    expect(await queueCount(page, 'Afmeldingen')).toEqual({ title: 0, rail: 0 });
  });
});

/* ---------------------------------------------------- restaurantsuggesties */

test.describe('Restaurantsuggesties (echte database)', () => {
  test('één aanmaken en één (dubbele) afwijzen, zonder dubbele vermelding', async ({ page }) => {
    await arrange('restaurant_suggestions', [
      { id: uid(K.sugg, 1), name: 'Proef Bistro Lindeboom', address: 'Lindeboomstraat 4', city: 'Utrecht', cuisine: 'Frans', suggester_email: 'bezoeker@proef.example', status: 'pending', created_at: wdAgo(2) },
      { id: uid(K.sugg, 2), name: R(0).name, address: tables.restaurants[0].address, city: 'Utrecht', cuisine: 'Italiaans', suggester_email: 'bezoeker@proef.example', status: 'pending', created_at: wdAgo(1) },
    ]);
    const before = await count('restaurants', '');
    await page.goto('/admin/vandaag/restaurantsuggesties');
    expect(await queueCount(page, 'Restaurantsuggesties')).toEqual({ title: 2, rail: 2 });
    const item = (n: string) => page.locator('.legacy div.border.rounded-lg:not(.bg-card)', { hasText: n });
    await item('Proef Bistro Lindeboom').getByRole('button', { name: 'Goedkeuren & aanmaken' }).click();
    await expect(page.getByText('Restaurant aangemaakt (inactief')).toBeVisible();
    await item(R(0).name).getByRole('textbox').fill('Staat al op Dishloopr');
    await item(R(0).name).getByRole('button', { name: 'Afwijzen' }).click();
    await expect(page.getByText('Afgewezen', { exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Goedgekeurd (1)' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Afgewezen (1)' })).toBeVisible();

    const made = await db<{ id: string; is_active: boolean; city_id: string; address: string; cuisines: string[] }>("restaurants?name=eq.Proef Bistro Lindeboom&select=id,is_active,city_id,address,cuisines");
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ is_active: false, city_id: R(0).city_id, address: 'Lindeboomstraat 4', cuisines: ['Frans'] });
    const s = await db<{ status: string; admin_notes: string | null; reviewed_by: string }>(`restaurant_suggestions?id=in.(${uid(K.sugg, 1)},${uid(K.sugg, 2)})&select=status,admin_notes,reviewed_by&order=id`);
    expect(s.map((x) => x.status)).toEqual(['approved', 'rejected']);
    expect(s[0].admin_notes).toContain(made[0].id);
    expect(s[1].admin_notes).toBe('Staat al op Dishloopr');
    expect(await count('restaurants', `name=eq.${encodeURIComponent(R(0).name)}&city_id=eq.${R(0).city_id}`)).toBe(1);
    expect(await count('restaurants', '')).toBe(before + 1);
  });
});

/* ------------------------------------------------------ gevonden restaurants */

test.describe('Gevonden restaurants (echte database, Overture-import en goedkeur-pipeline)', () => {
  const csv = [
    'status,name,lat,lng,overture_id,street,postcode,category,confidence,reason',
    'verified,Proef Eethuis Kade,52.0907,5.1214,proef-ovt-1,Oudegracht 101,3511 AB,restaurant,0.97,menu op eigen site',
    'reject,Proef Snackbar,52.0910,5.1200,proef-ovt-2,Oudegracht 5,3511 AA,fast_food,0.8,snackbar',
  ].join('\n');
  const upload = async (page: Page) => {
    await page.locator('#overture-file').setInputFiles({ name: 'proef-utrecht.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByText('1 zeker goed')).toBeVisible();
    await page.getByRole('combobox').filter({ hasText: 'Kies een stad' }).click();
    await page.getByRole('option', { name: 'Utrecht', exact: true }).click();
    await page.getByRole('button', { name: 'Importeren naar Review Queue' }).click();
  };

  test('bron is Overture; importeren, goedkeuren en herhalen geeft geen dubbele vestiging', async ({ page }) => {
    // One waiting candidate, so the queue opens with its screen.
    await arrange('discovery_results', { source: 'overture', external_id: 'proef-plaatshouder', name: 'Proef Plaatshouder', lat: 52.1, lng: 5.1, city_id: R(0).city_id, status: 'pending', triage: 'review', venue_category: 'restaurant' });
    await page.goto('/admin/vandaag/gevonden-restaurants');
    await expect(page.getByText('Google-scans staan stil, discovery loopt via Overture Maps')).toBeVisible();
    await expect(page.getByText('Stad importeren uit Overture Maps')).toBeVisible();

    await upload(page);
    await expect(page.getByText('1 kandidaten naar de Review Queue gestuurd, 0 gemarkeerd als bestaand restaurant')).toBeVisible();
    const cand = await db<{ id: string; status: string; source: string; triage: string; postcode: string }>('discovery_results?external_id=eq.proef-ovt-1&select=id,status,source,triage,postcode');
    expect(cand).toEqual([{ id: cand[0].id, status: 'pending', source: 'overture', triage: 'verified', postcode: '3511AB' }]);
    expect(await count('discovery_results', 'external_id=eq.proef-ovt-2')).toBe(0);

    // Same file again: nothing new.
    await upload(page);
    await expect(page.getByText(/kandidaten naar de Review Queue gestuurd/).last()).toBeVisible();
    expect(await count('discovery_results', 'external_id=eq.proef-ovt-1')).toBe(1);

    await page.getByRole('row', { name: /Proef Eethuis Kade/ }).getByRole('button').first().click();
    await expect(page.getByText(/Proef Eethuis Kade: \d+ gerechten, \d+\/\d+ stappen ok/)).toBeVisible({ timeout: 90_000 });
    console.log('PIJPLIJN:', await page.getByText(/Proef Eethuis Kade: \d+ gerechten/).innerText());
    const made = await db<{ id: string; name: string; city_id: string; overture_id: string }>('restaurants?overture_id=eq.proef-ovt-1&select=id,name,city_id,overture_id');
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ name: 'Proef Eethuis Kade', city_id: R(0).city_id });
    const [done] = await db<{ status: string; matched_restaurant_id: string }>('discovery_results?external_id=eq.proef-ovt-1&select=status,matched_restaurant_id');
    expect(done).toEqual({ status: 'approved', matched_restaurant_id: made[0].id });

    // Repeat the import after approval: still one candidate and one restaurant.
    await upload(page);
    await expect(page.getByText(/kandidaten naar de Review Queue gestuurd/).last()).toBeVisible();
    expect(await count('discovery_results', 'external_id=eq.proef-ovt-1')).toBe(1);
    expect(await count('discovery_results', 'external_id=eq.proef-ovt-1&status=eq.pending')).toBe(0);
    expect(await count('restaurants', 'overture_id=eq.proef-ovt-1')).toBe(1);
    expect(await count('restaurants', 'name=eq.Proef Eethuis Kade')).toBe(1);
  });
});

/* -------------------------------------------------------- handmatig nakijken */

test.describe('Handmatig nakijken (echte database)', () => {
  test('gemarkeerd restaurant openen, verbeteren en markering weghalen; filter en wachtrij kloppen', async ({ page }) => {
    const flagged = await count('restaurants', 'needs_manual_review=eq.true');
    await page.goto('/admin/restaurants?f=nakijken&q=' + encodeURIComponent(R(3).name));
    await expect(page.getByRole('button', { name: /Nakijken/ })).toContainText(String(flagged));
    await page.locator('button.place', { hasText: R(3).name }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/restaurants/${R(3).id}`));
    await page.getByRole('button', { name: 'Bewerken' }).click();
    await page.getByPlaceholder('https://instagram.com/restaurantnaam').fill('https://instagram.com/bistrowalnoot');
    await page.getByRole('button', { name: 'Social links opslaan' }).click();
    await expect(page.getByText('Social media links opgeslagen')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto('/admin/vandaag/handmatig-nakijken');
    expect(await queueCount(page, 'Handmatig nakijken')).toEqual({ title: flagged, rail: flagged });
    await expect(page.getByText(`Handmatig nakijken (${flagged})`)).toBeVisible();
    await page.getByRole('row', { name: new RegExp(`^${R(3).name} `) }).getByRole('checkbox').click();
    await page.getByRole('button', { name: 'Markeer nagekeken (1)' }).click();
    await expect(page.getByText('1 restaurant(s) gemarkeerd als nagekeken')).toBeVisible();
    await expect(page.getByText(`Handmatig nakijken (${flagged - 1})`)).toBeVisible();

    const [r] = await db<{ needs_manual_review: boolean; verified_at: string; instagram_url: string }>(`restaurants?id=eq.${R(3).id}&select=needs_manual_review,verified_at,instagram_url`);
    expect(r).toEqual({ needs_manual_review: false, verified_at: new Date().toISOString().slice(0, 10), instagram_url: 'https://instagram.com/bistrowalnoot' });
    expect(await count('restaurants', 'needs_manual_review=eq.true')).toBe(flagged - 1);

    await page.reload();
    expect(await queueCount(page, 'Handmatig nakijken')).toEqual({ title: flagged - 1, rail: flagged - 1 });
    await page.goto('/admin/restaurants?f=nakijken');
    await expect(page.getByRole('button', { name: /Nakijken/ })).toContainText(String(flagged - 1));
    await expect(page.locator('.foot')).toContainText(`van ${flagged - 1}`);
    await page.goto('/admin/restaurants?f=nakijken&q=' + encodeURIComponent(R(3).name));
    await expect(page.getByText('Geen restaurants gevonden')).toBeVisible();
  });
});
