import { test, expect, type Page } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import { api, owner, open, type Owner } from './fixture';
import { CONTENT, KNOWN, ANALYTICS } from '../../src/lib/eigenaarNav';

// Functional proofs of the owner dashboard against the isolated test project: every screen opens,
// Pro gating, old links and payment returns, search, review reply, Bekend om, switching restaurants.
const REVIEWS: [string, number, string, string?][] = [
  ['Jade V.', 5, 'De bouillon was heerlijk vol van smaak.'],
  ['Niels B.', 5, 'Wat een fijne plek aan het water.', 'Dank je wel voor je bezoek!'],
];
const result: Record<string, string> = {};
const errorsOf = (page: Page) => {
  const list: string[] = [];
  page.on('pageerror', e => list.push(e.message));
  return list;
};

test.describe('vrije eigenaar', () => {
  let o: Owner;
  test.beforeAll(async () => { o = await owner({ reviews: REVIEWS, count: 2 }); });
  test.afterAll(async () => { await o?.teardown(); });

  test('elk onderdeel opent zonder fout, Pro-onderdelen tonen de upgrade', async ({ page }) => {
    test.setTimeout(600_000);
    const errors = errorsOf(page);
    for (const k of KNOWN) {
      await open(page, o, '/eigenaar/' + k);
      await expect(page.locator('.eig main h1').first(), k).toBeVisible();
      await expect(page).toHaveURL(new RegExp('/eigenaar/' + k + '$'));
      await expect(page.getByText('Er ging iets mis'), k).toHaveCount(0);
      const pro = CONTENT.find(c => c[0] === k)?.[3] || (k.startsWith('analyse-') && k !== 'analyse-0');
      if (pro) await expect(page.getByText(/Owner Pro/).first(), k + ' toont Pro-upgrade').toBeVisible();
      result[k] = errors.length ? 'fout: ' + errors.join(' / ') : pro ? 'opent, Pro-upgrade zichtbaar' : 'opent';
      errors.length = 0;
    }
  });

  const LEGACY: [string, string][] = [
    ['/owner', '/eigenaar/vandaag'],
    ['/dashboard', '/eigenaar/vandaag'],
    ['/owner-dashboard', '/eigenaar/vandaag'],
    ['/owner-dashboard?tab=overview', '/eigenaar/vandaag'],
    ['/owner-dashboard?tab=profile', '/eigenaar/gegevens'],
    ['/owner-dashboard?tab=menu', '/eigenaar/pagina'],
    ['/owner-dashboard?tab=dish-confirmation', '/eigenaar/pagina'],
    ['/owner-dashboard?tab=reviews', '/eigenaar/gasten'],
    ['/owner-dashboard?tab=reservations', '/eigenaar/reserveren'],
    ['/owner-dashboard?tab=integrations', '/eigenaar/reserveren'],
    ['/owner-dashboard?tab=insights', '/eigenaar/resultaat'],
    ['/owner-dashboard?tab=optimization', '/eigenaar/analyse-13'],
    ['/owner-dashboard?tab=market', '/eigenaar/markt'],
    ['/owner-dashboard?tab=promotions', '/eigenaar/zichtbaarheid'],
    ['/owner-dashboard?tab=marketing', '/eigenaar/zichtbaarheid'],
    ['/owner-dashboard?tab=settings', '/eigenaar/instellingen'],
    ['/owner-dashboard?tab=invoices', '/eigenaar/facturen'],
    ['/owner-dashboard?section=evenementen', '/eigenaar/kalender'],
    ['/owner-dashboard?newsletter=success', '/eigenaar/aanbod'],
    ['/owner-dashboard?pro_checkout=cancelled', '/eigenaar/pro'],
    ['/owner-dashboard?pro_checkout=success', '/eigenaar/resultaat'],
    ['/owner-dashboard?event_checkout=success', '/eigenaar/kalender'],
    ['/owner-dashboard?promo=success', '/eigenaar/aanbod'],
    ['/owner-dashboard?tag_added=Vegan', '/eigenaar/aanbod'],
    ['/owner-dashboard?package_checkout=success', '/eigenaar/zichtbaarheid'],
    ['/owner-dashboard?featured=success', '/eigenaar/zichtbaarheid'],
    ['/owner-dashboard?listing=success', '/eigenaar/zichtbaarheid'],
    ['/owner-dashboard?sponsored=success', '/eigenaar/zichtbaarheid'],
    ['/owner-dashboard?simulation=success', '/eigenaar/simulatie'],
    ['/owner-dashboard?payment=cancelled', '/eigenaar/zichtbaarheid'],
    ['/owner-dashboard?spotlight=success', '/eigenaar/aanbod'],
    ['/owner-dashboard?verification=cancelled', '/eigenaar/vandaag'],
    ['/owner?welcome=1', '/eigenaar/vandaag?welcome=1'],
    ['/eigenaar/reviews', '/eigenaar/gasten'],
    ['/eigenaar/bestaat-niet', '/eigenaar/vandaag'],
    ['/eigenaar', '/eigenaar/vandaag'],
  ];
  for (const [from, to] of LEGACY) {
    test(`oude link ${from} gaat naar ${to}`, async ({ page }) => {
      await open(page, o, from);
      await expect(page).toHaveURL(new RegExp(to.replace(/[?]/g, '\\?') + '$'));
      await expect(page.locator('.eig main h1').first()).toBeVisible();
      // A return URL alone never proves a payment: no success wording on arrival.
      await expect(page.getByText(/Betaling ontvangen|toegevoegd|gekocht|besteld/)).toHaveCount(0);
      result['link ' + from] = 'naar ' + to;
    });
  }

  test('zoeken met Cmd+K, Ctrl+K en de menuknop', async ({ page }) => {
    await open(page, o, '/eigenaar/vandaag');
    await expect(page.locator('.eig main h1').first()).toBeVisible();
    await page.keyboard.press('Meta+k');
    await page.getByRole('dialog').getByRole('combobox').fill('bekend om');
    await expect(page.getByRole('option', { name: /Mijn pagina|Menu/ }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await page.getByRole('dialog').getByRole('combobox').fill('facturen');
    await page.getByRole('option', { name: /Facturen/ }).first().click();
    await expect(page).toHaveURL(/\/eigenaar\/facturen$/);
    await page.getByRole('button', { name: 'Alle functies' }).first().click();
    await expect(page.getByRole('dialog').getByRole('combobox')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.eig main h1').first().click();
    await page.keyboard.press('?');
    const help = page.getByRole('dialog', { name: 'Hulp en sneltoetsen' });
    await expect(help).toContainText('⌘ K of Ctrl K');
    await help.getByRole('button', { name: 'Neem contact op' }).click();
    await expect(page.getByRole('dialog', { name: 'Neem contact op' })).toBeVisible();
    result.zoeken = 'Cmd+K, Ctrl+K en Alle functies openen de zoeklijst; ? opent Hulp en sneltoetsen met contact';
  });

  test('review beantwoorden vanaf Vandaag wordt opgeslagen', async ({ page }) => {
    await open(page, o, '/eigenaar/vandaag');
    await page.getByRole('button', { name: 'Beantwoord review' }).click();
    const d = page.getByRole('dialog');
    await d.locator('#reactie').fill('Dank je wel, tot snel!');
    await d.getByRole('button', { name: 'Antwoord plaatsen' }).click();
    await expect(d).toHaveCount(0);
    await expect.poll(async () => (await api(`/rest/v1/reviews?select=owner_response&restaurant_id=eq.${o.restaurants[0].id}&body=eq.De%20bouillon%20was%20heerlijk%20vol%20van%20smaak.`))[0]?.owner_response).toBe('Dank je wel, tot snel!');
    result.review = 'antwoord opgeslagen in reviews.owner_response';
  });

  test('AI-antwoord vraagt Pro bij een gratis eigenaar', async ({ page }) => {
    await open(page, o, '/eigenaar/gasten');
    await expect(page.locator('.eig main h1').first()).toBeVisible();
    const btn = page.getByRole('button', { name: 'Beantwoorden' });
    const d = page.getByRole('dialog');
    if (await btn.count()) {
      await btn.first().click();
      await d.getByRole('button', { name: /AI/ }).click();
      await expect(page).toHaveURL(/\/eigenaar\/pro$/);
      result.ai = 'gratis: AI-knop gaat naar Owner Pro';
    } else result.ai = 'geen onbeantwoorde review meer om te testen';
  });

  test('wisselen van vestiging toont alleen gegevens van de gekozen zaak', async ({ page }) => {
    const [a, b] = o.restaurants;
    await open(page, o, '/eigenaar/gasten');
    await expect(page.getByText(REVIEWS[1][2])).toBeVisible();
    await page.locator('.chooser').first().click();
    await page.getByRole('dialog').getByRole('button', { name: b.name }).click();
    await expect(page.locator('.chooser').first()).toContainText(b.name);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Reviews', exact: true })).toBeVisible();
    await expect(page.getByText(REVIEWS[1][2])).toHaveCount(0);
    await page.locator('.chooser').first().click();
    await page.getByRole('dialog').getByRole('button', { name: a.name }).click();
    await expect(page.getByText(REVIEWS[1][2])).toBeVisible();
    result.wisselen = 'reviews van zaak A verdwijnen bij zaak B en komen terug';
  });

  test('laadfout toont een melding met Opnieuw proberen in plaats van een leeg account', async ({ page }) => {
    await page.route(/\/rest\/v1\/restaurants\?.*claimed_by_owner_id/, route => route.fulfill({ status: 500, body: '{}' }));
    await open(page, o, '/eigenaar/vandaag');
    await expect(page.getByRole('alert')).toContainText('Je restaurants laden niet');
    await expect(page.getByText('Nog geen restaurant')).toHaveCount(0);
    await page.unroute(/\/rest\/v1\/restaurants\?.*claimed_by_owner_id/);
    await page.getByRole('button', { name: 'Opnieuw proberen' }).click();
    await expect(page.getByRole('heading', { name: 'Vandaag', level: 1 })).toBeVisible();
    result['laadfout'] = 'melding met Opnieuw proberen, daarna laadt Vandaag';
  });

  test('mobiel: onderbalk met vijf plekken en Alle functies', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, o, '/eigenaar/vandaag');
    const bar = page.locator('.bottomnav');
    await expect(bar).toBeVisible();
    for (const n of ['Vandaag', 'Mijn pagina', 'Gasten', 'Resultaat', 'Zichtbaarheid']) await expect(bar.getByText(n, { exact: true })).toBeVisible();
    await bar.getByText('Resultaat', { exact: true }).click();
    await expect(page).toHaveURL(/\/eigenaar\/resultaat$/);
    await page.getByRole('button', { name: 'Alle functies' }).first().click();
    await expect(page.getByRole('dialog').getByRole('combobox')).toBeVisible();
    result.mobiel = 'onderbalk en Alle functies werken op 390 px';
  });
});

test.describe('Bekend om', () => {
  // The test project has only six dishes, all linked to this restaurant: borrow three rows and restore them.
  let o: Owner;
  const made: string[] = [];
  let before: { id: string; status: string; is_signature: boolean }[] = [];
  test.beforeAll(async () => {
    o = await owner();
    before = await api(`/rest/v1/restaurant_dishes?select=id,status,is_signature&restaurant_id=eq.${o.restaurants[0].id}&order=id`);
    if (before.length < 3) throw new Error('Te weinig gerechten in het testproject');
    await api(`/rest/v1/restaurant_dishes?restaurant_id=eq.${o.restaurants[0].id}`, { method: 'PATCH', body: JSON.stringify({ is_signature: false }) });
    for (const [j, r] of before.slice(0, 3).entries()) {
      await api(`/rest/v1/restaurant_dishes?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: j < 2 ? 'verified_by_owner' : 'suggested' }) });
      made.push(r.id);
    }
  });
  test.afterAll(async () => {
    if (before.length) await api(`/rest/v1/restaurant_dishes?restaurant_id=eq.${o.restaurants[0].id}`, { method: 'PATCH', body: JSON.stringify({ is_signature: false }) });
    for (const r of before) await api(`/rest/v1/restaurant_dishes?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: r.status, is_signature: r.is_signature }) });
    await o?.teardown();
  });

  test('ster kiezen, wisselen met bevestiging en voorgesteld gerecht bevestigen', async ({ page }) => {
    await open(page, o, '/eigenaar/pagina');
    const sig = async () => (await api(`/rest/v1/restaurant_dishes?select=id&restaurant_id=eq.${o.restaurants[0].id}&is_signature=eq.true`)).map((x: { id: string }) => x.id);
    const stars = page.locator('.eig button.dish');
    await expect(stars.first()).toBeVisible();
    const d = page.getByRole('dialog');
    await page.locator('.eig button.dish[aria-pressed=false]').first().click();
    if (await d.getByText('Vervang je gerecht').isVisible().catch(() => false)) await d.getByRole('button', { name: 'Vervangen' }).click();
    await expect.poll(async () => (await sig()).length).toBe(1);
    const first = (await sig())[0];
    await expect(page.locator('.eig button.dish[aria-pressed=true]')).toHaveCount(1);
    await page.locator('.eig button.dish[aria-pressed=false]').first().click();
    await expect(d.getByText('Vervang je gerecht')).toBeVisible();
    await d.getByRole('button', { name: 'Vervangen' }).click();
    await expect.poll(async () => { const s = await sig(); return s.length === 1 && s[0] !== first; }).toBe(true);
    await page.getByRole('button', { name: 'Bevestigen' }).click();
    await expect.poll(async () => (await api(`/rest/v1/restaurant_dishes?select=status&id=eq.${made[2]}`))[0]?.status).toBe('verified_by_owner');
    result['bekend om'] = 'kiezen, wisselen na bevestiging, voorgesteld gerecht bevestigd';
  });
});

test.describe('Pro-eigenaar', () => {
  let o: Owner;
  test.beforeAll(async () => { o = await owner({ pro: true }); });
  test.afterAll(async () => { await o?.teardown(); });

  test('Pro-onderdelen openen zonder upgrade', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = errorsOf(page);
    const keys = [...CONTENT.filter(c => c[3]).map(c => c[0]), ...ANALYTICS.map((_, j) => 'analyse-' + j), 'export', 'bezoekers', 'markt'];
    for (const k of keys) {
      await open(page, o, '/eigenaar/' + k);
      await expect(page.locator('.eig main h1').first(), k).toBeVisible();
      await expect(page.getByText('Owner Pro functie'), k + ' zonder Pro-slot').toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Bekijk Owner Pro' }), k + ' zonder upgradekaart').toHaveCount(0);
      result['pro ' + k] = errors.length ? 'fout: ' + errors.join(' / ') : 'opent met Pro';
      errors.length = 0;
    }
  });
});

test.describe('niet geverifieerde eigenaar', () => {
  let o: Owner;
  test.beforeAll(async () => { o = await owner({ verified: false }); });
  test.afterAll(async () => { await o?.teardown(); });

  for (const k of ['resultaat', 'gerechten', 'aanbod', 'reserveren', 'team']) {
    test(`${k} is afgeschermd tot verificatie`, async ({ page }) => {
      await open(page, o, '/eigenaar/' + k);
      await expect(page.getByRole('button', { name: 'Verifieer je restaurant' }).first()).toBeVisible();
      result['onverifieerd ' + k] = 'Verifieer je restaurant zichtbaar';
    });
  }
});

test('landing geeft de zoekterm door aan de claimpagina', async ({ page }) => {
  await page.goto('/voor-restaurants');
  await page.getByLabel('Naam van je restaurant').fill('Osteria Limoen');
  await page.getByRole('button', { name: 'Claim gratis' }).click();
  await expect(page).toHaveURL(/\/claim\?zoek=Osteria%20Limoen$/);
  // Signed out the claim page asks to log in first and must come back with the same search.
  await page.getByRole('button', { name: 'Inloggen of registreren' }).click();
  await expect(page).toHaveURL(/\/login\?redirect=%2Fclaim%3Fzoek%3DOsteria%2520Limoen/);
  await page.goto('/for-restaurants');
  await expect(page).toHaveURL(/\/voor-restaurants$/);
  result.landing = 'zoekterm naar /claim, /for-restaurants verwijst door';
});

test('uitgelogd: dashboard en oude link sturen naar inloggen in plaats van eindeloos te laden', async ({ page }) => {
  await page.goto('/eigenaar/vandaag');
  await expect(page).toHaveURL(/\/login\?redirect=%2Feigenaar%2Fvandaag$/, { timeout: 15_000 });
  await page.goto('/owner-dashboard');
  await expect(page).toHaveURL(/\/login\?redirect=%2Feigenaar%2Fvandaag$/, { timeout: 15_000 });
  result['uitgelogd'] = '/eigenaar/vandaag en /owner-dashboard sturen naar /login met redirect';
});

test('uitnodiging blijft zichtbaar als de posities niet laden', async ({ page }) => {
  // Production hit the statement timeout in restaurant_positions for some restaurants.
  const [r] = await api('/rest/v1/restaurants?select=name,slug&is_active=eq.true&order=id&limit=1');
  await page.route(/\/rest\/v1\/rpc\/restaurant_positions/, route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"code":"57014","message":"canceling statement due to statement timeout"}' }));
  await page.goto('/voor-restaurants/' + r.slug);
  await expect(page.getByRole('heading', { level: 1, name: r.name })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Je posities zijn nu niet beschikbaar. Probeer het later opnieuw.')).toBeVisible();
  await expect(page.getByText('Uitnodiging niet geladen')).toHaveCount(0);
  result['uitnodiging-posities-fout'] = 'uitnodiging toont naam en melding, geen foutpagina';
});

test.afterAll(() => {
  mkdirSync('test-results/eigenaar', { recursive: true });
  writeFileSync('test-results/eigenaar/functies.json', JSON.stringify(result, null, 1));
});

test.describe('publieke links en bewijsstuk', () => {
  let o: Owner;
  let r: { id: string; slug: string };
  test.beforeAll(async () => {
    o = await owner({ count: 0 });
    [r] = await api('/rest/v1/restaurants?select=id,slug&is_active=eq.true&claimed_by_owner_id=is.null&order=id&limit=1');
  });
  test.afterAll(async () => { await o?.teardown(); });

  test('QR-links voor menu en feedback en de app-terugkeer blijven werken', async ({ page }) => {
    // The test project has no menu: publish one for the QR page and remove it afterwards.
    await api('/rest/v1/restaurant_menus', { method: 'POST', body: JSON.stringify({ restaurant_id: r.id, status: 'published', items: [{ category: 'Hoofdgerechten', name: 'Proefgerecht', description: null, price: 12.5 }] }) });
    try {
      await page.goto('/menu/' + r.slug);
      await expect(page.getByText('Proefgerecht')).toBeVisible();
    } finally {
      await api('/rest/v1/restaurant_menus?restaurant_id=eq.' + r.id, { method: 'DELETE' });
    }
    await page.goto('/feedback/' + r.id);
    await expect(page.getByText('Hoe was je ervaring?')).toBeVisible();
    await expect(page.getByRole('heading', { name: '404' })).toHaveCount(0);
    await page.goto('/app/eigenaar/vandaag?pro_checkout=success');
    await expect(page.getByRole('link', { name: 'Verder op de website' })).toHaveAttribute('href', '/eigenaar/vandaag?pro_checkout=success');
    result['qr-links'] = '/menu/:slug en /feedback/:id openen, /app/* geeft de route terug aan de app';
  });

  test('verborgen uitnodiging: menu-reden blijft claimbaar, andere reden lekt niets', async ({ page }) => {
    const hidden = await api('/rest/v1/restaurants?select=id,name,slug&is_active=eq.false&claimed_by_owner_id=is.null&order=id&limit=2');
    expect(hidden.length, 'twee inactieve testrestaurants').toBe(2);
    const [menu, other] = hidden as { id: string; name: string; slug: string }[];
    await api('/rest/v1/restaurants_verborgen', { method: 'POST', body: JSON.stringify([{ id: menu.id, reden: 'menu', was_active: true }, { id: other.id, reden: 'gesloten', was_active: true }]) });
    try {
      await page.goto('/voor-restaurants/' + menu.slug);
      await expect(page.getByRole('heading', { name: menu.name, level: 1 })).toBeVisible();
      await expect(page.getByText('Je pagina is verborgen omdat je menu ontbreekt.')).toBeVisible();
      await expect(page.getByText('Er zijn nog geen actuele posities.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Claim gratis' })).toBeVisible();
      await page.goto('/voor-restaurants/' + other.slug);
      await expect(page.getByRole('heading', { name: 'Restaurant niet gevonden' })).toBeVisible();
      await expect(page.getByText(other.name)).toHaveCount(0);
    } finally {
      await api(`/rest/v1/restaurants_verborgen?id=in.(${menu.id},${other.id})`, { method: 'DELETE' });
    }
    result['verborgen uitnodiging'] = 'menu-reden: naam, uitleg en Claim gratis zonder posities; andere reden: niet gevonden zonder naam';
  });

  test('afmelden: link werkt, ongeldige link meldt dat, verzoek wordt opgeslagen', async ({ page }) => {
    const email = `afmeld-proef-${Date.now()}@test.example`;
    const [contact] = await api('/rest/v1/restaurant_contacts', { method: 'POST', body: JSON.stringify({ restaurant_id: r.id, email, bron: 'proef' }) });
    try {
      await page.goto(`/voor-restaurants/afmelden?slug=${r.slug}&t=00000000-0000-4000-8000-00000000dead`);
      await page.getByRole('button', { name: 'Geen uitnodigingen meer' }).click();
      await expect(page.getByRole('alert')).toContainText('Deze afmeldlink werkt niet');
      await page.goto(`/voor-restaurants/afmelden?slug=${r.slug}&t=${contact.afmeld_token}`);
      await page.getByRole('button', { name: 'Geen uitnodigingen meer' }).click();
      await expect(page).toHaveURL(/\/voor-restaurants\/bedankt$/);
      const [after] = await api(`/rest/v1/restaurant_contacts?select=afgemeld_op&restaurant_id=eq.${r.id}&email=eq.${encodeURIComponent(email)}`);
      expect(after.afgemeld_op, 'afgemeld_op gezet').toBeTruthy();
    } finally {
      await api(`/rest/v1/restaurant_contacts?restaurant_id=eq.${r.id}&email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });
    }
    await page.goto('/voor-restaurants/afmelden?slug=' + r.slug);
    // Known restaurant: wait until its card replaces the restaurant name field.
    await expect(page.getByLabel('Restaurantnaam')).toHaveCount(0);
    await expect(page.locator('.eig .venue')).toBeVisible();
    await page.getByLabel('E-mailadres').fill(email);
    await page.getByLabel('Je naam').fill('Proef Aanvrager');
    await page.getByRole('button', { name: 'Verzoek indienen' }).click();
    await expect(page).toHaveURL(/\/voor-restaurants\/bedankt$/);
    const requests = await api(`/rest/v1/restaurant_optout_requests?select=id&email=eq.${encodeURIComponent(email)}`);
    expect(requests.length, 'één verzoek opgeslagen').toBe(1);
    await api(`/rest/v1/restaurant_optout_requests?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });
    result['afmelden'] = 'ongeldige link meldt fout, geldige link zet afgemeld_op, formulier slaat één verzoek op';
  });

  test('bewijsstuk: nul, zes en verkeerde bestanden worden geweigerd zonder aanvraag', async ({ page }) => {
    await open(page, o, '/claim/' + r.slug);
    await page.getByRole('button', { name: /Upload een bewijsstuk/ }).click();
    await page.getByLabel('Volledige naam').fill('Proef Eigenaar');
    await page.getByLabel('Functie').fill('Eigenaar');
    await page.getByLabel('Telefoonnummer').fill('0612345678');
    const send = page.getByRole('button', { name: 'Aanvraag indienen' });
    await send.click();
    await expect(page.getByRole('alert')).toHaveText('Kies een bestand.');
    const png = (n: number) => ({ name: `bewijs-${n}.png`, mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') });
    await page.getByLabel('Bewijsstuk').setInputFiles([1, 2, 3, 4, 5, 6].map(png));
    await send.click();
    await expect(page.getByRole('alert')).toHaveText('Kies maximaal 5 bestanden.');
    await page.getByLabel('Bewijsstuk').setInputFiles([{ name: 'bewijs.txt', mimeType: 'text/plain', buffer: Buffer.from('tekst') }]);
    await send.click();
    await expect(page.getByRole('alert')).toHaveText('Gebruik een foto of pdf.');
    const claims = await api(`/rest/v1/restaurant_claims?select=id&user_id=eq.${o.userId}`);
    expect(claims, 'geen aanvraag aangemaakt').toEqual([]);
    result['bewijsstuk'] = '0, 6 en .txt geweigerd met melding, geen aanvraag aangemaakt';
  });
});
