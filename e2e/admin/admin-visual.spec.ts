// Paired screenshots: the approved reference (served locally, demo data) next to the build (local
// stand-in data). Same browser, viewport, theme and photos. Writes oplevering/beelden/<naam>-{referentie,bouw}.png
// and oplevering/vergelijking.html. Run with ADMIN_REF_DIR set to the folder holding Dishloopr-Admin.html.
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const MOCK = 'http://127.0.0.1:54398';
const REF = 'http://127.0.0.1:8088/Dishloopr-Admin.html';
const OUT = path.resolve(import.meta.dirname, '../../oplevering');
const R1 = '00000001-0000-4000-8000-000000000001';
const pairs: { name: string; note: string }[] = [];

type Side = 'referentie' | 'bouw';
type Shot = {
  name: string; note: string; w: number; h: number; dark?: boolean;
  ref: string; build: string;
  act?: (p: Page, side: Side) => Promise<void>;
  /** Build-side stand-in state: 'laden' | 'fout' | 'lang'. The reference reaches it through its own demo dialog. */
  state?: { area: 'Vandaag' | 'Restaurants'; v: 'laden' | 'fout' | 'leeg' | 'lang' };
};

async function settle(p: Page) {
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
}

async function refState(p: Page, area: string, v: string) {
  await p.getByRole('button', { name: 'Voorbeeld', exact: true }).click();
  const dlg = p.getByRole('dialog');
  const label = { laden: 'Laden', fout: 'Fout', leeg: 'Leeg', lang: 'Lange lijst' }[v]!;
  const block = dlg.locator('div', { has: p.getByRole('heading', { name: area, exact: true }) }).last();
  await block.getByRole('button', { name: label, exact: true }).click();
  if (await dlg.isVisible()) await p.keyboard.press('Escape');
}

async function buildState(p: Page, s: NonNullable<Shot['state']>) {
  if (s.v === 'laden') await p.request.post(MOCK + '/__delay?ms=60000');
  if (s.v === 'fout') {
    for (const t of s.area === 'Vandaag' ? ['admin_queue_snapshot', 'restaurant_claims', 'claim_requests', 'contact_messages'] : ['restaurants'])
      await p.request.post(MOCK + '/__fail?always=1&table=' + t);
  }
  if (s.v === 'lang' && s.area === 'Vandaag') await p.request.post(MOCK + '/__many?table=claim_requests&n=80');
}

const desk = { w: 1440, h: 1000 }, mob = { w: 390, h: 844 };
const tabs = ['overzicht', 'menu', 'eigenaar', 'reviews', 'gegevens', 'logboek'];
const openMenu = async (p: Page) => { await p.locator(p.viewportSize()!.width > 1120 ? '.dl-aside, aside' : '.dl-header, header').getByRole('button', { name: 'Alle functies' }).first().click(); };

const SHOTS: Shot[] = [
  { name: 'desk-vandaag-bewijs', note: 'Vandaag, eerste claim open met bewijsstuk', ...desk, ref: '#/vandaag/claims', build: '/admin/vandaag/claims' },
  { name: 'desk-contact', note: 'Contactberichten', ...desk, ref: '#/vandaag/contactberichten', build: '/admin/vandaag/contactberichten' },
  {
    name: 'desk-restaurants-selectie', note: 'Restaurantlijst met twee geselecteerde rijen', ...desk, ref: '#/restaurants', build: '/admin/restaurants',
    act: async (p) => { const t = p.locator('tbody tr').locator('input[type=checkbox], [role=checkbox]'); await t.nth(0).click(); await t.nth(1).click(); },
  },
  ...tabs.map((t): Shot => ({ name: 'desk-detail-' + t, note: 'Restaurantdetail, tab ' + t, ...desk, ref: '#/restaurants/r001/' + t, build: `/admin/restaurants/${R1}/${t}` })),
  { name: 'desk-datakwaliteit', note: 'Datakwaliteit', ...desk, ref: '#/datakwaliteit', build: '/admin/datakwaliteit' },
  { name: 'desk-campagnes', note: 'Berichten, Campagnes', ...desk, ref: '#/berichten', build: '/admin/berichten' },
  { name: 'desk-postvak', note: 'Berichten, Postvak', ...desk, ref: '#/berichten/postvak', build: '/admin/berichten/postvak' },
  { name: 'desk-catalogus', note: 'Catalogus', ...desk, ref: '#/catalogus', build: '/admin/catalogus' },
  { name: 'desk-omzet', note: 'Omzet, Bestellingen', ...desk, ref: '#/omzet/bestellingen', build: '/admin/omzet/bestellingen' },
  { name: 'desk-inzichten', note: 'Inzichten', ...desk, ref: '#/inzichten/kerncijfers', build: '/admin/inzichten' },
  { name: 'desk-overzicht', note: 'Vandaag, Overzicht', ...desk, ref: '#/vandaag/overzicht', build: '/admin/vandaag/overzicht' },
  { name: 'desk-menu-leeg', note: 'Alle functies zonder zoekterm', ...desk, ref: '#/vandaag', build: '/admin/vandaag', act: openMenu },
  { name: 'desk-menu-zoek', note: 'Alle functies met zoekterm website', ...desk, ref: '#/vandaag', build: '/admin/vandaag', act: async (p) => { await openMenu(p); await p.getByRole('combobox', { name: 'Zoek een functie' }).fill('website'); } },
  { name: 'desk-donker-vandaag', note: 'Donkere modus, Vandaag', ...desk, dark: true, ref: '#/vandaag/claims?donker=1', build: '/admin/vandaag/claims' },
  { name: 'desk-donker-restaurants', note: 'Donkere modus, Restaurants', ...desk, dark: true, ref: '#/restaurants?donker=1', build: '/admin/restaurants' },
  ...(['laden', 'fout', 'leeg', 'lang'] as const).flatMap((v): Shot[] => [
    { name: 'desk-vandaag-' + v, note: 'Vandaag, toestand ' + v, ...desk, ref: '#/vandaag', build: v === 'leeg' ? '/admin/vandaag' : '/admin/vandaag/claims', state: { area: 'Vandaag', v } },
    { name: 'desk-restaurants-' + v, note: 'Restaurants, toestand ' + v, ...desk, ref: '#/restaurants', build: v === 'leeg' ? '/admin/restaurants?q=zzzonbekend' : '/admin/restaurants', state: { area: 'Restaurants', v } },
  ]).filter((s) => !(s.name === 'desk-vandaag-leeg')),
  { name: 'mob-vandaag', note: 'Mobiel, Vandaag', ...mob, ref: '#/vandaag/claims', build: '/admin/vandaag/claims' },
  { name: 'mob-menu-open', note: 'Mobiel, menu open', ...mob, ref: '#/vandaag', build: '/admin/vandaag', act: openMenu },
  { name: 'mob-menu-zoek', note: 'Mobiel, zoekresultaten', ...mob, ref: '#/vandaag', build: '/admin/vandaag', act: async (p) => { await openMenu(p); await p.getByRole('combobox', { name: 'Zoek een functie' }).fill('website'); } },
  { name: 'mob-menu-geen', note: 'Mobiel, geen resultaten', ...mob, ref: '#/vandaag', build: '/admin/vandaag', act: async (p) => { await openMenu(p); await p.getByRole('combobox', { name: 'Zoek een functie' }).fill('qqqxyz'); } },
  { name: 'mob-contact', note: 'Mobiel, dagelijkse route Contact', ...mob, ref: '#/vandaag/contactberichten', build: '/admin/vandaag/contactberichten' },
  { name: 'mob-restaurants', note: 'Mobiel, dagelijkse route Restaurants', ...mob, ref: '#/restaurants', build: '/admin/restaurants' },
  { name: 'mob-detail', note: 'Mobiel, restaurantdetail met vaste acties', ...mob, ref: '#/restaurants/r001/overzicht', build: `/admin/restaurants/${R1}/overzicht` },
  { name: 'mob-donker', note: 'Mobiel, donkere modus', ...mob, dark: true, ref: '#/vandaag/claims?donker=1', build: '/admin/vandaag/claims' },
  { name: 'mob-vandaag-fout', note: 'Mobiel, Vandaag fout', ...mob, ref: '#/vandaag', build: '/admin/vandaag', state: { area: 'Vandaag', v: 'fout' } },
  { name: 'mob-restaurants-leeg', note: 'Mobiel, Restaurants leeg', ...mob, ref: '#/restaurants', build: '/admin/restaurants?q=zzzonbekend', state: { area: 'Restaurants', v: 'leeg' } },
  ...[320, 430].flatMap((w): Shot[] => [
    { name: `w${w}-vandaag`, note: `${w} px, Vandaag`, w, h: 844, ref: '#/vandaag/claims', build: '/admin/vandaag/claims' },
    { name: `w${w}-restaurants`, note: `${w} px, Restaurants`, w, h: 844, ref: '#/restaurants', build: '/admin/restaurants' },
    { name: `w${w}-detail`, note: `${w} px, restaurantdetail`, w, h: 844, ref: '#/restaurants/r001/overzicht', build: `/admin/restaurants/${R1}/overzicht` },
  ]),
];

test.beforeAll(() => fs.mkdirSync(path.join(OUT, 'beelden'), { recursive: true }));

for (const s of SHOTS) {
  test(s.name, async ({ browser }) => {
    for (const side of ['referentie', 'bouw'] as Side[]) {
      const ctx = await browser.newContext({
        viewport: { width: s.w, height: s.h }, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam',
        storageState: side === 'bouw' ? path.join(import.meta.dirname, 'auth-state.json') : undefined,
        colorScheme: s.dark ? 'dark' : 'light',
      });
      const p = await ctx.newPage();
      await p.request.post(MOCK + '/__reset');
      if (side === 'bouw') {
        await p.addInitScript((dark) => localStorage.setItem('dishloopr-theme', dark ? 'dark' : 'light'), !!s.dark);
        if (s.state) await buildState(p, s.state);
        await p.goto(s.build);
        await expect(p.locator('main[data-admin-section]')).toBeVisible();
      } else {
        await p.goto(REF + s.ref);
        await expect(p.locator('main')).toBeVisible({ timeout: 30_000 });
        if (s.state) await refState(p, s.state.area, s.state.v);
      }
      if (s.state?.v !== 'laden') await settle(p); else await p.waitForTimeout(800);
      if (s.act) await s.act(p, side);
      await p.waitForTimeout(300);
      await p.screenshot({
        path: path.join(OUT, 'beelden', `${s.name}-${side}.png`),
        animations: 'disabled',
        // Only the reference's demo controls are hidden: they are not part of the product.
        mask: side === 'referentie' ? [p.getByRole('button', { name: 'Voorbeeld', exact: true })] : [],
      });
      await ctx.close();
    }
    await (await browser.newContext()).request.post(MOCK + '/__reset');
    pairs.push({ name: s.name, note: s.note });
  });
}

test.afterAll(() => {
  const rows = SHOTS.filter((s) => pairs.some((x) => x.name === s.name)).map((s) => `
  <section><h2>${s.note} <small>${s.w} × ${s.h}${s.dark ? ' · donker' : ''}</small></h2>
  <div class="pair"><figure><figcaption>Referentie</figcaption><img loading="lazy" src="beelden/${s.name}-referentie.png"></figure>
  <figure><figcaption>Bouw</figcaption><img loading="lazy" src="beelden/${s.name}-bouw.png"></figure></div></section>`).join('');
  fs.writeFileSync(path.join(OUT, 'vergelijking.html'), `<!doctype html><meta charset="utf-8"><title>Beheer: referentie en bouw</title>
<style>body{font:14px system-ui;margin:24px;background:#f6f5f2}h2{font-size:15px;margin:32px 0 8px}small{color:#777;font-weight:400}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}figure{margin:0}figcaption{font-weight:600;margin-bottom:4px}
img{width:100%;border:1px solid #ddd;background:#fff}</style>
<h1>Beheer: referentie naast bouw</h1><p>Zelfde browser, breedte, thema en foto’s. Referentie met voorbeeldgegevens, bouw met lokale testgegevens. De demoknop Voorbeeld van de referentie is gemaskeerd.</p>${rows}`);
});
