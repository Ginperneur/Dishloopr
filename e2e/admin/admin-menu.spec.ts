// Copy into the project's Playwright test directory. Use an isolated, authenticated
// administrator fixture and baseURL. The implementation supplies the data attributes.
// This suite only navigates. Add mutation tests with the project's isolated seed data.
import { test, expect, type Page } from '@playwright/test'

const screen = (p: Page) => p.locator('main[data-admin-section]:visible')
const field = (p: Page) => p.getByRole('combobox', { name: 'Zoek een functie', exact: true })
const active = (p: Page, id: string) => expect(screen(p)).toHaveAttribute('data-admin-section', id)
const open = async (p: Page) => {
  const launcher = p.getByRole('button', { name: 'Alle functies', exact: true })
  await launcher.click()
  await expect(field(p)).toBeVisible()
  await expect(field(p)).toHaveValue('')
}
for (const width of [390, 1440]) {
  test.describe('Beheer op ' + width + ' px', () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 980 }, hasTouch: width === 390 })
    test.beforeEach(async ({ page }) => {
      await page.goto('/admin')
      await expect(screen(page)).toBeVisible()
    })
    test('Zoeken, selecteren, wissen, geen resultaat, toetsen en terugkeer', async ({ page }) => {
      const url = page.url()
      const requests: string[] = []
      page.on('request', (req) => {
        if (/\/(profiles|restaurants)(\?|$)/.test(req.url()) && /ilike|functiezoekproef/i.test(req.url()))
          requests.push(req.method())
      })
      await open(page)
      const input = field(page)
      await input.fill('functiezoekproef987654')
      await expect(page.getByText('Geen functie gevonden', { exact: true })).toBeVisible()
      await input.press('Enter')
      expect(page.url()).toEqual(url)
      await page.getByRole('button', { name: 'Alle functies tonen', exact: true }).click()
      await expect(input).toHaveValue('')
      await input.fill('mail')
      const list = page.getByRole('listbox', { name: 'Gevonden functies' })
      const rows = list.getByRole('option')
      await expect(rows.nth(1)).toBeVisible()
      await input.press('ArrowDown')
      await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'true')
      await input.press('ArrowUp')
      await expect(rows.first()).toHaveAttribute('aria-selected', 'true')
      await page.getByRole('button', { name: 'Zoekopdracht wissen' }).click()
      await expect(input).toBeFocused()
      await input.fill('COORDINATEN')
      await expect(rows.first()).toHaveAttribute('data-function-id', 'geocode')
      await input.press('Enter')
      await expect(input).toBeHidden()
      await active(page, 'geocode')
      await page.reload()
      await active(page, 'geocode')
      await open(page)
      await input.fill('zonder website')
      await rows.first().click()
      await active(page, 'missing-website')
      await open(page)
      await input.fill('jkk')
      await input.press('Escape')
      await expect(input).toBeHidden()
      await expect(page.getByRole('button', { name: 'Alle functies', exact: true })).toBeFocused()
      await active(page, 'missing-website')
      expect(requests).toEqual([])
      await page.keyboard.press('Control+k')
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(field(page)).toHaveCount(0)
      await page.keyboard.press('Escape')
    })
    test('Iedere zichtbare ingang heeft een werkende, herlaadbare bestemming', async ({ page }) => {
      test.setTimeout(300000)
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.name))
      await open(page)
      const menu = page.getByRole('dialog', { name: 'Alle functies' })
      const ids = await menu
        .locator('button[data-function-id]')
        .evaluateAll((nodes) => nodes.map((el) => el.getAttribute('data-function-id') || ''))
      expect(ids.length).toBeGreaterThan(0)
      expect(new Set(ids).size).toEqual(ids.length)
      for (const id of ids) {
        expect(id).toMatch(/^[a-z0-9-]+$/)
        await test.step(id, async () => {
          await menu.locator('button[data-function-id="' + id + '"]').click()
          await expect(menu).toBeHidden()
          await active(page, id)
          await expect(screen(page).getByText('Deze pagina bestaat niet meer.', { exact: true })).toHaveCount(
            0
          )
          const dest = page.url()
          await page.reload()
          await active(page, id)
          expect(page.url()).toEqual(dest)
          expect(
            await page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)
          ).toBeLessThanOrEqual(1)
          await open(page)
        })
      }
      expect(errors).toEqual([])
    })
  })
}
