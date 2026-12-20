// Proofs against the isolated test project: real RLS, database functions and edge functions.
import { test, expect } from '@playwright/test';
import { db, count, insert, refill } from './echt';
import { uid } from './mock-supabase.mjs';

test.beforeEach(async () => { await refill(); });

test.describe('Claims (echte database)', () => {
  test('bewijsclaim goedkeuren maakt de aanvrager eigenaar, ook na herladen', async ({ page }) => {
    const claim = uid(4, 1);
    await page.goto('/admin/vandaag/claims');
    const first = page.locator('.claim.opened');
    await expect(first).toContainText('Osteria Limoen');
    await first.getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText('Claim goedgekeurd')).toBeVisible();
    const [c] = await db<{ status: string }>(`restaurant_claims?id=eq.${claim}&select=status`);
    expect(c.status).toBe('verified');
    const [r] = await db<{ claimed_by_owner_id: string; claim_status: string }>(`restaurants?id=eq.${uid(1, 1)}&select=claimed_by_owner_id,claim_status`);
    expect(r).toMatchObject({ claimed_by_owner_id: uid(3, 1) });
    await page.reload();
    await expect(page.locator('.claim', { hasText: 'Osteria Limoen' })).toHaveCount(0);
  });

  test('een bewijsclaim met zijn eigen claimverzoek staat één keer in de rij', async ({ page }) => {
    // submit_manual writes both rows; only the restaurant_claims row may show, because only that path mails.
    const [proof] = await db<{ restaurant_id: string; user_id: string }>(`restaurant_claims?id=eq.${uid(4, 1)}&select=restaurant_id,user_id`);
    await insert('claim_requests', { ...proof, status: 'pending' });
    await page.goto('/admin/vandaag/claims');
    await expect(page.locator('.claim', { hasText: 'Osteria Limoen' })).toHaveCount(1);
    await expect(page.locator('.claim', { hasText: 'Osteria Limoen' })).toContainText('Bewijsstuk');
  });

  test('afwijzen bewaart de reden en de claim verdwijnt uit de rij', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    await page.locator('.claim.opened').getByRole('button', { name: 'Afwijzen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Aanvraag afwijzen' });
    await dialog.getByLabel('Reden voor afwijzing').fill('Document hoort bij een ander bedrijf');
    await dialog.getByRole('button', { name: 'Afwijzen' }).click();
    await expect(page.getByText('Aanvraag afgewezen')).toBeVisible();
    const [c] = await db<{ status: string }>(`restaurant_claims?id=eq.${uid(4, 1)}&select=status`);
    expect(c.status).toBe('rejected');
  });

  test('oude verzoeken samen goedkeuren werkt per item in de database', async ({ page }) => {
    await page.goto('/admin/vandaag/claims');
    await page.getByLabel('Alle selecteerbare verzoeken').check();
    await page.getByRole('button', { name: 'Samen goedkeuren' }).click();
    await page.getByRole('dialog', { name: 'Selectie goedkeuren' }).getByRole('button', { name: 'Goedkeuren' }).click();
    await expect(page.getByText('2 aanvragen goedgekeurd')).toBeVisible();
    expect(await count('claim_requests', `id=in.(${uid(5, 1)},${uid(5, 2)})&status=eq.approved`)).toBe(2);
  });
});

test.describe('Contact (echte database)', () => {
  test('afhandelen zet status, tijdstip en notitie op precies één bericht', async ({ page }) => {
    await page.goto('/admin/vandaag/contactberichten');
    const first = page.locator('article.item').first();
    await first.getByLabel('Interne notitie').fill('Link gecontroleerd');
    await first.getByRole('button', { name: 'Afhandelen' }).click();
    await expect(page.getByText('Contactbericht afgehandeld')).toBeVisible();
    const rows = await db<{ id: string; status: string; handled_at: string | null; admin_notes: string | null }>('contact_messages?select=id,status,handled_at,admin_notes&order=created_at');
    const handled = rows.filter((r) => r.status === 'afgehandeld');
    expect(handled).toHaveLength(1);
    expect(handled[0].admin_notes).toBe('Link gecontroleerd');
    expect(handled[0].handled_at).toMatch(/^\d{4}-/);
  });
});

test.describe('Rechten (echte RLS)', () => {
  test('de wachtrijtellingen komen uit de database', async ({ page }) => {
    await page.goto('/admin/vandaag');
    const open = await count('contact_messages', 'status=eq.nieuw');
    await expect(page.getByRole('main')).toContainText(String(open));
  });
});
