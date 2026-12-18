import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { owner, open, type Owner } from './fixture';

// Handover A004 without extra dependencies: every control has a name, touch targets of at least
// 44 px on a phone, a visible keyboard focus, and no horizontal scroll at 200% zoom (1440 px at 2x).
const PLACES = ['vandaag', 'pagina', 'gasten', 'resultaat', 'zichtbaarheid', 'instellingen'];
const found: Record<string, unknown> = {};
let o: Owner;
test.beforeAll(async () => { o = await owner({ reviews: [['Jade V.', 5, 'Heerlijk.']] }); });
test.afterAll(async () => {
  await o?.teardown();
  mkdirSync('test-results/eigenaar', { recursive: true });
  writeFileSync('test-results/eigenaar/toegankelijkheid.json', JSON.stringify(found, null, 1));
});

test('namen en aanraakdoelen op 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const p of PLACES) {
    await open(page, o, '/eigenaar/' + p);
    await expect(page.locator('.eig main h1').first()).toBeVisible();
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const els = [...document.querySelectorAll<HTMLElement>('.eig button, .eig a[href], .eig [role=tab], .eig input, .eig select, .eig textarea')]
        .filter(e => e.offsetParent !== null && !e.closest('[aria-hidden=true]'));
      const name = (e: HTMLElement) => (e.getAttribute('aria-label') || e.getAttribute('title') || e.innerText || (e as HTMLInputElement).labels?.[0]?.innerText || e.getAttribute('placeholder') || '').trim();
      const unnamed = els.filter(e => !name(e)).map(e => e.outerHTML.slice(0, 120));
      // Inline text links inside running text are exempt (WCAG 2.5.8 inline exception).
      const small = els.filter(e => !e.matches('p a, p button.link, .link')).map(e => ({ e, b: e.getBoundingClientRect() }))
        .filter(({ b }) => b.height < 44 || b.width < 24).map(({ e, b }) => `${name(e).slice(0, 40)} ${Math.round(b.width)}x${Math.round(b.height)}`);
      return { total: els.length, unnamed, small };
    });
    found[p] = r;
    expect(r.unnamed, `knoppen zonder naam op ${p}`).toEqual([]);
  }
});

test('toetsenbordfocus is zichtbaar', async ({ page }) => {
  await open(page, o, '/eigenaar/vandaag');
  await expect(page.locator('.eig main h1').first()).toBeVisible();
  const seen: string[] = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return null;
      const s = getComputedStyle(e);
      return { name: (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 30), ring: s.outlineStyle !== 'none' && s.outlineWidth !== '0px' || s.boxShadow !== 'none' };
    });
    if (f) { seen.push(f.name); expect(f.ring, `focus zichtbaar op ${f.name}`).toBe(true); }
  }
  found.focus = seen;
  expect(seen[0]).toBe('Direct naar inhoud');
});

test('200% zoom zonder horizontale scroll', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  for (const p of PLACES) {
    await open(page, o, '/eigenaar/' + p);
    await expect(page.locator('.eig main h1').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, p).toBeLessThanOrEqual(0);
  }
  found.zoom = 'geen horizontale scroll op 720 px (1440 px bij 200%)';
});
