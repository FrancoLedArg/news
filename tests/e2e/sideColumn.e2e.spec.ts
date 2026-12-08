import { expect, type Page, test } from '@playwright/test'

import { addBlock } from '../../src/utils/db/blocks'
import { livePostsPage } from '../../src/utils/db/posts'
import { emptyDatabase } from '../helpers/db'
import { seedSite } from '../helpers/seed'

const sideColumn = (page: Page) => page.getByRole('complementary', { name: 'Columna lateral' })
const blocks = (page: Page) => sideColumn(page).locator('[data-block]')
const isSticky = (page: Page, index: number) =>
  blocks(page)
    .nth(index)
    .evaluate((el) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        if (getComputedStyle(e).position === 'sticky') return true
      }
      return false
    })

test.describe('Side column (#161)', () => {
  let mostReadTitles: string[]

  test.beforeAll(async () => {
    mostReadTitles = (await seedSite()).mostReadTitles
  })

  test('shows the blocks in the ads map’s order, Más leídas 2 slots tall, nothing sticky on Home', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/')
    const stack = blocks(page)
    await expect(stack).toHaveCount(5)
    await expect(stack.nth(0)).toContainText('Publicidad')
    await expect(stack.nth(1).getByRole('heading', { level: 2 })).toHaveText('Más leídas')
    await expect(stack.nth(2).getByRole('heading', { level: 2 })).toHaveText('Clima')
    await expect(stack.nth(3).getByRole('heading', { level: 2 })).toHaveText('Dólar')
    await expect(stack.nth(4).getByRole('img', { name: 'Seguinos' })).toBeVisible()

    const ad = await stack.nth(0).boundingBox()
    const most = await stack.nth(1).boundingBox()
    expect(Math.round(ad!.height)).toBe(300)
    expect(Math.round(most!.height)).toBe(600)
    expect(await isSticky(page, 1)).toBe(false)
  })

  test('Más leídas lists the 5 most read posts with their category and age', async ({ page }) => {
    await page.goto('/')
    const most = sideColumn(page).getByRole('region', { name: 'Más leídas' })
    await expect(most.getByRole('heading', { level: 3 })).toHaveText(mostReadTitles)
    await expect(most.getByRole('listitem').first().locator('time')).toBeVisible()
    await most.getByRole('link', { name: mostReadTitles[0] }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(mostReadTitles[0])
  })

  test('on a post page the first block stays beside the top and the rest stick', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    const [post] = (await livePostsPage({ page: 1, perPage: 1 })).posts
    await page.goto(`/nota/${post.slug}`)
    expect(await isSticky(page, 0)).toBe(false)
    expect(await isSticky(page, 1)).toBe(true)
    expect(await isSticky(page, 4)).toBe(true)
  })

  test('on a phone the column comes after the posts', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const lastPost = await page.locator('article').last().boundingBox()
    const column = await sideColumn(page).boundingBox()
    expect(column!.y).toBeGreaterThan(lastPost!.y + lastPost!.height)
    expect(column!.width).toBeLessThanOrEqual(390)
  })
})

test.describe('Side column with no visits yet', () => {
  test.beforeAll(async () => {
    await emptyDatabase()
    await addBlock({ type: 'widget', location: 'side', widget: 'mostRead' })
  })

  test('Más leídas says there are none this week', async ({ page }) => {
    await page.goto('/')
    await expect(
      sideColumn(page)
        .getByRole('region', { name: 'Más leídas' })
        .getByText('Todavía no hay notas leídas esta semana.'),
    ).toBeVisible()
  })
})
