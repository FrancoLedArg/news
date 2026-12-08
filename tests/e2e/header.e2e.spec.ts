import { expect, type Page, test } from '@playwright/test'

import { addCategory } from '@/utils/db/categories'

import { categoryNames } from '../../scripts/seedData'
import { emptyDatabase } from '../helpers/db'
import { seedSite } from '../helpers/seed'

const byName = (a: string, b: string) => a.localeCompare(b, 'es')
// Each category row ends in an arrow.
const row = (name: string) => `${name}→`

/** Tabs from the focused element until `stop` gets focus, and returns the category links it went through. */
async function tabThroughCategories(page: Page, stop: string) {
  const reached: string[] = []
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab')
    const focused = page.locator(':focus')
    const text = (await focused.textContent())?.trim() ?? ''
    if (text.startsWith(stop)) return reached
    if (await focused.evaluate((el) => !!el.closest('nav[aria-label="Categorías"]'))) {
      reached.push(text.replace(/→$/, ''))
    }
  }
  throw new Error(`Tab never reached "${stop}"`)
}

test.describe('The header and menu (#90, #93)', () => {
  test('the bar has the logo, YouTube and Menú, and no categories', async ({ page }) => {
    await seedSite()
    await page.goto('/categoria/deportes')
    const header = page.getByRole('banner')
    await expect(header.getByRole('link', { name: 'BOTICA, portada' })).toHaveAttribute('href', '/')
    await expect(header.getByRole('link', { name: /YouTube/ })).toHaveAttribute(
      'href',
      'https://www.youtube.com/@botica',
    )
    await expect(header.getByRole('button', { name: 'Menú' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await expect(page.getByRole('navigation', { name: 'Categorías' })).toHaveCount(0)
  })

  test('the menu opens and closes with the keyboard and shows every category and the widgets', async ({
    page,
  }) => {
    await seedSite()
    await page.goto('/')
    const button = page.getByRole('button', { name: 'Menú' })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    const menu = page.locator('#menu')
    await expect(menu.getByRole('navigation', { name: 'Categorías' }).getByRole('link')).toHaveText(
      [...categoryNames].sort(byName).map(row),
    )
    // Six categories fit: no "Ver todas" button.
    await expect(menu.getByRole('button', { name: /Ver todas/ })).toHaveCount(0)
    await expect(menu.getByRole('region', { name: 'Más leídas' })).toBeVisible()
    await expect(menu.getByRole('region', { name: 'Clima' })).toBeVisible()
    await expect(menu.getByRole('region', { name: 'Dólar' })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(menu).toHaveCount(0)
    await expect(button).toBeFocused()

    await page.keyboard.press('Space')
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Space')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  test('a category link opens its page and closes the menu', async ({ page }) => {
    await seedSite()
    await page.goto('/')
    await page.getByRole('button', { name: 'Menú' }).click()
    await page
      .getByRole('navigation', { name: 'Categorías' })
      .getByRole('link', { name: 'Interior' })
      .click()
    await expect(page).toHaveURL('/categoria/interior')
    await expect(page.locator('#menu')).toHaveCount(0)
  })

  test('on desktop, categories past 22 are hidden from the keyboard until "Ver todas"', async ({
    page,
  }) => {
    await seedSite()
    const extra = Array.from({ length: 20 }, (_, i) => `Sección ${String(i + 1).padStart(2, '0')}`)
    for (const name of extra) await addCategory({ name })
    const all = [...categoryNames, ...extra].sort(byName)

    await page.goto('/')
    await page.getByRole('button', { name: 'Menú' }).focus()
    await page.keyboard.press('Enter')
    expect(await tabThroughCategories(page, 'Ver todas')).toEqual(all.slice(0, 22))

    const more = page.getByRole('button', { name: `Ver todas las categorías (${all.length})` })
    await expect(more).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Ver menos' })).toBeFocused()
    await page.getByRole('button', { name: 'Menú' }).focus()
    expect(await tabThroughCategories(page, 'Ver menos')).toEqual(all)
  })

  test('on a phone, only the first 6 categories until "Ver todas"', async ({ page }) => {
    await seedSite()
    await addCategory({ name: 'Turismo' })
    const all = [...categoryNames, 'Turismo'].sort(byName)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const header = page.getByRole('banner')
    await expect(header.getByRole('link', { name: 'YouTube' })).toBeVisible()
    await page.getByRole('button', { name: 'Menú' }).focus()
    await page.keyboard.press('Enter')
    expect(await tabThroughCategories(page, 'Ver todas')).toEqual(all.slice(0, 6))
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Menú' }).focus()
    expect(await tabThroughCategories(page, 'Ver menos')).toEqual(all)
  })

  test('the YouTube link hides when Datos del sitio has none', async ({ page }) => {
    await emptyDatabase()
    await page.goto('/')
    await expect(page.getByRole('banner').getByRole('link', { name: /YouTube/ })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Menú' })).toBeVisible()
  })
})
