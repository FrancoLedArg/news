import { expect, test } from '@playwright/test'

import { categoryNames } from '../../scripts/seedData'
import { seedSite } from '../helpers/seed'

let titles: string[]

test.describe('Home', () => {
  test.beforeAll(async () => {
    titles = (await seedSite()).postTitles
  })

  test('lists the 12 newest posts under "Lo último", with page numbers to the older ones', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lo último')
    const headlines = page.locator('article h2')
    await expect(headlines).toHaveText(titles.slice(0, 12))

    const pages = page.getByRole('navigation', { name: 'Páginas' })
    await expect(pages.getByRole('link')).toHaveText(['2', '3', 'Siguiente ›'])
    await expect(pages.locator('[aria-current="page"]')).toHaveText('1')
    await pages.getByRole('link', { name: 'Siguiente' }).click()
    await expect(page).toHaveURL('/pagina/2')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lo último · Página 2 de 3')
    await expect(headlines).toHaveText(titles.slice(12, 24))

    await pages.getByRole('link', { name: '3' }).click()
    await expect(headlines).toHaveText(titles.slice(24))
    await expect(pages.getByRole('link', { name: 'Siguiente' })).toHaveCount(0)
    await pages.getByRole('link', { name: '1' }).click()
    await expect(page).toHaveURL('/')
    expect((await page.goto('/pagina/4'))?.status()).toBe(404)
    expect((await page.goto('/pagina/cero'))?.status()).toBe(404)
  })

  test('each card shows its post’s first category and age', async ({ page }) => {
    await page.goto('/')
    // Seed: post 1 is in Política. Its age text depends on the clock (ageLabel.test.ts checks it).
    const tags = page.getByRole('article').first().getByRole('paragraph').first()
    await expect(tags).toContainText('Política')
    await expect(tags.locator('time')).toHaveText(/^(Hace \d+ (min|h)|Ayer)$/)
  })

  test('has the menu with every category A to Z, the banner ad and the side column', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Menú' }).click()
    const menu = page.getByRole('navigation', { name: 'Categorías' }).getByRole('listitem')
    // Each row ends in an arrow.
    const rows = [...categoryNames]
      .sort((a, b) => a.localeCompare(b, 'es'))
      .map((name) => `${name}→`)
    await expect(menu).toHaveText(rows)
    await page.getByRole('button', { name: 'Menú' }).click()
    await expect(page.getByRole('img', { name: 'Publicidad 970×250' })).toBeVisible()
    const side = page.getByRole('complementary', { name: 'Columna lateral' })
    await expect(side.getByRole('heading', { name: /Clima/ })).toBeVisible()
    await expect(side.getByText('24°')).toBeVisible()
    await expect(side.getByRole('heading', { name: 'Dólar' })).toBeVisible()
    await expect(side.getByRole('img', { name: 'Publicidad' })).toBeVisible()
  })

  test('opens a post from the list', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: titles[1] }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titles[1])
  })

  test('an address that matches nothing gets a Spanish 404 with a link to Home', async ({
    page,
  }) => {
    const response = await page.goto('/no-existe-esta-direccion')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible()
    await page.getByRole('link', { name: 'Volver a la portada' }).click()
    await expect(page).toHaveURL('/')
  })
})
