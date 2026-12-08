import { expect, test } from '@playwright/test'

import { slugify } from '@/utils/slugify'

import { categoryNames } from '../../scripts/seedData'
import { seedSite } from '../helpers/seed'

let newest: string

// Every public screen at phone width (CODING_STANDARDS): nothing spills sideways, and no script error.
test.describe('Public pages on a phone (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test.beforeAll(async () => {
    newest = (await seedSite()).postTitles[0]
  })

  test('Home, a category and a post fit the screen with no script errors', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))

    const pages = ['/', `/categoria/${slugify(categoryNames[0])}`, `/nota/${slugify(newest)}`]
    for (const path of pages) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        390,
      )
    }
    expect(errors).toEqual([])
  })

  test('shows a cover whole in its 16:9 frame (ADR 0016)', async ({ page }) => {
    await page.goto('/')
    const cover = page.getByRole('article').first().getByRole('img').first()
    await expect(cover).toHaveCSS('object-fit', 'contain')
  })
})
