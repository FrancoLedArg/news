import { expect, test, type Page } from '@playwright/test'

import { argentinaDay } from '../../src/utils/blockStatus'
import { addCategory } from '../../src/utils/db/categories'
import { addPost } from '../../src/utils/db/posts'
import { addShare, addVisit } from '../../src/utils/db/readerCounts'
import type { Source } from '../../src/utils/readerCounts'
import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

const day = 86_400_000
const title = 'Choque en la avenida Belgrano'
// Went up 10 days ago, so its first 7 days are over.
const publishedAt = new Date(Date.now() - 10 * day)
const publishDay = argentinaDay(publishedAt)
const week = admin(`/estadisticas?periodo=semana&dia=${publishDay}`)
const periodLabel = (page: Page) => page.locator('b', { hasText: /^[A-Z][a-z]+ \d{4}$/ })
let postId: number
let email: string

test.describe('Estadísticas (#112)', () => {
  test.beforeEach(async () => {
    await emptyDatabase()
    email = (await seedStaff('admin')).email
    const category = await addCategory({ name: 'Policiales' })
    postId = (await addPost({ title, summary: 'B', categoryIds: [category.id], publishedAt })).id
    const visits = async (n: number, source: Source, at: Date, post?: number) => {
      for (let i = 0; i < n; i++)
        await addVisit({ post, source, device: 'phone', place: 'Tucumán' }, at)
    }
    await visits(12, 'whatsapp', publishedAt, postId)
    await visits(3, 'google', publishedAt, postId)
    await addShare(postId, 'whatsapp', publishedAt)
    // A counted day long before, so the page can step back.
    await visits(1, 'other', new Date(Date.now() - 60 * day))
  })

  test('opens from the menu, steps through periods and opens one post', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await login(page, email)
    await page
      .getByRole('navigation', { name: 'Menú del panel' })
      .getByRole('link', { name: 'Estadísticas' })
      .click()
    await expect(page.getByRole('heading', { level: 1, name: 'Estadísticas' })).toBeVisible()
    for (const part of [
      'Cómo nos fue',
      'Qué notas rindieron',
      'Qué conviene publicar',
      'Quién nos lee',
    ])
      await expect(page.getByRole('heading', { level: 2, name: part })).toBeVisible()

    await page.goto(week)
    const best = page.getByRole('region', { name: 'Rindieron más' })
    await expect(best.getByRole('listitem').filter({ hasText: title })).toContainText('15')
    await expect(page.getByRole('region', { name: 'Hora de publicación' })).toContainText(
      'Pruebe con Mes o Año',
    )

    const period = page.getByRole('navigation', { name: 'Período' })
    await period.getByRole('link', { name: 'Año' }).click()
    await expect(page).toHaveURL(/periodo=ano/)
    await period.getByRole('link', { name: 'Mes' }).click()
    await expect(page).toHaveURL(/periodo=mes/)
    const label = await periodLabel(page).textContent()
    await page.getByRole('link', { name: 'Anterior' }).click()
    await expect(periodLabel(page)).not.toHaveText(label!)

    await page.goto(week)
    await best.getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Visitas por día' })).toContainText(
      '15En sus primeros 7 días',
    )
    await expect(page.getByRole('link', { name: 'Ver la nota' })).toHaveAttribute(
      'target',
      '_blank',
    )
    await expect(page.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      `/notas/${postId}`,
    )
    // The back link above the title: its arrow is hidden from screen readers.
    await page.locator('a', { hasText: '← Estadísticas' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Estadísticas' })).toBeVisible()
  })

  test('nothing spills sideways on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await login(page, email)
    for (const path of [week, admin(`/estadisticas/${postId}`)]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true)
    }
  })
})
