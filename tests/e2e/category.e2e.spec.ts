import { expect, test } from '@playwright/test'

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
    await page
      .getByRole('navigation', { name: 'Categorías' })
      .getByRole('link', { name: 'Interior' })
      .click()
    await expect(page).toHaveURL('/categoria/interior')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Interior')
    // Seed: post i has category i % 6 first, and every third post also has category (i + 2) % 6. Interior is 2.
    const expected = titles.filter((_, i) => i % 6 === 2 || (i % 3 === 0 && (i + 2) % 6 === 2))
    await expect(page.locator('article h2')).toHaveText(expected)
  })

  test('an unknown category gets its own 404', async ({ page }) => {
    const response = await page.goto('/categoria/no-existe')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Categoría no encontrada' })).toBeVisible()
  })
})
