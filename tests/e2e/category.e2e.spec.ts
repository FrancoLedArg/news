import { expect, test } from '@playwright/test'

import { addCategory, updateCategory } from '../../src/utils/db/categories'
import { addPost } from '../../src/utils/db/posts'
import { seedSite } from '../helpers/seed'

let titles: string[]

test.describe('Category page', () => {
  test.beforeAll(async () => {
    titles = (await seedSite()).postTitles
  })

  test('lists the posts of a category, newest first, the ones where it is second too', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Menú' }).click()
    await page
      .getByRole('navigation', { name: 'Categorías' })
      .getByRole('link', { name: 'Interior' })
      .click()
    await expect(page).toHaveURL('/categoria/interior')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Interior')
    // Seed: post i has category i % 6 first, and every third post also has category (i + 2) % 6. Interior is 2.
    const expected = titles.filter((_, i) => i % 6 === 2 || (i % 3 === 0 && (i + 2) % 6 === 2))
    await expect(page.locator('article h2')).toHaveText(expected)
    // 12 posts or fewer: no page numbers. Each card shows its post's first category, here Política for post 1.
    await expect(page.getByRole('navigation', { name: 'Páginas' })).toHaveCount(0)
    await expect(page.getByRole('article').first()).toContainText('Política')
  })

  test('shows the description under the name, and as the page’s description', async ({ page }) => {
    const description = 'Viajes, termas y fiestas de toda la provincia.'
    await addCategory({ name: 'Turismo', description })
    await page.goto('/categoria/turismo')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turismo')
    await expect(page.getByText(description)).toBeVisible()
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', description)
  })

  test('an empty category says so and leads to Home', async ({ page }) => {
    await addCategory({ name: 'Ciencia' })
    await page.goto('/categoria/ciencia')
    await expect(page.getByText('Todavía no hay notas en Ciencia.')).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(0)
    await page.getByRole('link', { name: 'Ver lo último' }).click()
    await expect(page).toHaveURL('/')
  })

  test('from page 2, says where you are and the name leads back to page 1', async ({ page }) => {
    const judicial = await addCategory({ name: 'Judiciales' })
    for (let i = 1; i <= 13; i++) {
      await addPost({
        title: `Causa número ${i}`,
        summary: 'B',
        categoryIds: [judicial.id],
        publishedAt: new Date(Date.now() - i * 60_000),
      })
    }
    await page.goto('/categoria/judiciales')
    await expect(page.getByText(/Página \d+ de/)).toHaveCount(0)
    await page.getByRole('navigation', { name: 'Páginas' }).getByRole('link', { name: '2' }).click()
    await expect(page).toHaveURL('/categoria/judiciales/pagina/2')
    await expect(page.getByText('Página 2 de 2')).toBeVisible()
    await expect(page.locator('article h2')).toHaveText(['Causa número 13'])
    await page.getByRole('heading', { level: 1 }).getByRole('link', { name: 'Judiciales' }).click()
    await expect(page).toHaveURL('/categoria/judiciales')
    expect((await page.goto('/categoria/judiciales/pagina/3'))?.status()).toBe(404)
  })

  test('an old address of a renamed category leads to its new one, page numbers too', async ({
    page,
  }) => {
    const { id } = await addCategory({ name: 'Espectáculos' })
    await updateCategory(id, { name: 'Cultura y espectáculos' })
    const response = await page.goto('/categoria/espectaculos')
    expect(response?.request().redirectedFrom()?.url()).toMatch(/\/categoria\/espectaculos$/)
    await expect(page).toHaveURL('/categoria/cultura-y-espectaculos')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cultura y espectáculos')
    await page.goto('/categoria/espectaculos/pagina/1')
    await expect(page).toHaveURL('/categoria/cultura-y-espectaculos')
  })

  test('an unknown category gets its own 404', async ({ page }) => {
    const response = await page.goto('/categoria/no-existe')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Categoría no encontrada' })).toBeVisible()
  })
})
