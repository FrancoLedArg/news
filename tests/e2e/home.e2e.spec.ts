import { expect, test } from '@playwright/test'

import { categoryNames } from '../../scripts/seedData'
import { seedSite } from '../helpers/seed'

let titles: string[]

test.describe('Home', () => {
  test.beforeAll(async () => {
    titles = (await seedSite()).postTitles
  })

  test('lists the 20 newest posts, then "Más notas" leads to page 2 with the rest', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Últimas notas')
    const headings = page.locator('article h2')
    await expect(headings).toHaveText(titles.slice(0, 20))

    await page.getByRole('link', { name: 'Más notas' }).click()
    await expect(page).toHaveURL('/pagina/2')
    await expect(headings).toHaveText(titles.slice(20))
    await expect(page.getByRole('link', { name: 'Más notas' })).toHaveCount(0)
    expect((await page.goto('/pagina/3'))?.status()).toBe(404)
  })

  test('has the menu with every category A to Z, the banner ad and the side column', async ({
    page,
  }) => {
    await page.goto('/')
    const menu = page.getByRole('navigation', { name: 'Categorías' }).getByRole('listitem')
    await expect(menu).toHaveText([...categoryNames].sort((a, b) => a.localeCompare(b, 'es')))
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
