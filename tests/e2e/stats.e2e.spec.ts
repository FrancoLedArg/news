import { test, expect } from '@playwright/test'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { argentinaDay } from '../../src/lib/blockStatus'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

const marker = `e2e estadísticas ${Date.now()}`
const title = `Nota ${marker}`
const day = 86_400_000
// Went up 10 days ago, so its first 7 days are over.
const publishedAt = new Date(Date.now() - 10 * day)
const publishDay = argentinaDay(publishedAt)
let postId: number

test.describe('Statistics page', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    const category = await payload.create({ collection: 'categories', data: { name: marker } })
    // A draft given a publish moment directly: no cover image, no site refresh.
    postId = (
      await payload.create({
        collection: 'posts',
        data: { title, categories: [category.id] },
        draft: true,
      })
    ).id
    await payload.db.updateOne({
      collection: 'posts',
      id: postId,
      data: { publishedAt: publishedAt.toISOString() },
    })
    const add = (kind: string, key: string, count: number) =>
      payload.db.drizzle.execute(sql`
        insert into reader_post_counts (day, post_id, kind, key, count) values (${publishDay}, ${postId}, ${kind}, ${key}, ${count})`)
    await add('source', 'whatsapp', 1200)
    await add('source', 'google', 300)
    await add('share', 'whatsapp', 30)
    // A counted day long before, so the page can step back. It adds 1 to that day's "Otros" visits and stays.
    await payload.db.drizzle.execute(sql`
      insert into reader_site_counts (day, kind, key, count) values (${argentinaDay(new Date(Date.now() - 60 * day))}, 'source', 'other', 1)
      on conflict (day, kind, key) do update set count = reader_site_counts.count + 1`)
  })

  test.afterAll(async () => {
    const payload = await getPayload({ config })
    // Its counts go with it.
    await payload.delete({ collection: 'posts', where: { title: { equals: title } } })
    await payload.delete({ collection: 'categories', where: { name: { equals: marker } } })
    await cleanupTestStaff()
  })

  test('opens from the menu, steps through periods and opens one post', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await login({ page, user: testStaff })
    await page
      .getByRole('navigation', { name: 'Menú del panel' })
      .getByRole('link', { name: 'Estadísticas' })
      .click()
    await expect(page.getByRole('heading', { level: 1, name: 'Estadísticas' })).toBeVisible()

    await page.goto(`/admin/estadisticas?periodo=semana&dia=${publishDay}`)
    const best = page.getByRole('region', { name: 'Rindieron más' })
    await expect(best.getByRole('listitem').filter({ hasText: title })).toContainText('1.500')
    await expect(page.getByRole('region', { name: 'Más compartidas' })).toContainText('2 %')

    await page
      .getByRole('navigation', { name: 'Período' })
      .getByRole('link', { name: 'Año' })
      .click()
    await expect(page).toHaveURL(/periodo=ano/)
    await page
      .getByRole('navigation', { name: 'Período' })
      .getByRole('link', { name: 'Mes' })
      .click()
    const label = await page.getByText(/^[A-Z][a-z]+ \d{4}$/).textContent()
    await page.getByRole('link', { name: 'Anterior' }).click()
    await expect(page.getByText(/^[A-Z][a-z]+ \d{4}$/)).not.toHaveText(label!)

    await page.goto(`/admin/estadisticas?periodo=semana&dia=${publishDay}`)
    await best.getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page.getByText('1.500').first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      `/admin/collections/posts/${postId}`,
    )
    await page.getByRole('link', { name: '← Estadísticas' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Estadísticas' })).toBeVisible()
  })

  test('nothing spills sideways on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await login({ page, user: testStaff })
    for (const path of [`?periodo=semana&dia=${publishDay}`, `?nota=${postId}`]) {
      await page.goto(`/admin/estadisticas${path}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true)
    }
  })
})
