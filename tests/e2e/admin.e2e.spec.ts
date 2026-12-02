import { test, expect } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import type { Reading } from '../../src/payload-types.js'
import { login } from '../helpers/login'
import { restoreReadings } from '../helpers/readings'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

test.describe('Admin', () => {
  test.beforeAll(seedTestStaff)
  test.afterAll(cleanupTestStaff)

  test('shows the login page', async ({ page }) => {
    await page.goto('/admin/login')
    await expect(page.locator('#field-email')).toBeVisible()
    await expect(page.locator('#field-password')).toBeVisible()
  })

  test('staff can log in and stay logged in after a reload', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.reload()
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.locator('span[title="Dashboard"]').first()).toBeVisible()
  })

  test('opens on the start screen, with a weather service down and the dollar working', async ({
    page,
  }) => {
    const payload = await getPayload({ config })
    const before: Reading = await payload.findGlobal({ slug: 'readings' })
    const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
    await payload.updateGlobal({
      slug: 'readings',
      data: { weather: { readAt: ago(90) }, dollar: { readAt: ago(10) } },
    })
    try {
      await login({ page, user: testStaff })
      await expect(page.getByRole('heading', { name: 'Hola, Staff' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Nueva nota' })).toHaveAttribute(
        'href',
        '/admin/collections/posts/create',
      )
      // The menu has its own Ver el sitio link; this is the start screen's button.
      await expect(page.locator('a.btn', { hasText: 'Ver el sitio' })).toHaveAttribute(
        'target',
        '_blank',
      )
      for (const box of ['Publicidad', 'Borradores']) {
        await expect(page.getByRole('heading', { name: box })).toBeVisible()
      }
      await expect(page.locator('section', { hasText: 'SMN' })).toContainText(/Caído\s*desde/)
      await expect(page.locator('section', { hasText: 'DolarApi' })).toContainText('Funciona')
    } finally {
      await restoreReadings(payload, before)
    }
  })

  test('shows the readers column, with a label for the day under the pointer', async ({ page }) => {
    await login({ page, user: testStaff })
    for (const box of ['Hoy', 'De dónde llegan', 'Desde dónde leen']) {
      await expect(page.getByRole('heading', { name: box })).toBeVisible()
    }
    await expect(page.getByText('Visitas hoy')).toBeVisible()
    await expect(page.getByText('Compartidas hoy')).toBeVisible()
    const hoy = page.locator('section', {
      has: page.getByRole('heading', { name: 'Hoy', exact: true }),
    })
    await expect(hoy.getByRole('link', { name: 'Estadísticas' })).toHaveAttribute(
      'href',
      '/admin/estadisticas',
    )

    // 14 days on the line, today last; its label shows only under the pointer.
    const days = page.getByRole('img', { name: /visitas$/ })
    await expect(days).toHaveCount(14)
    const today = days.last()
    await expect(today).toHaveAttribute('aria-label', /^Hoy, hasta ahora: [\d.]+ visitas$/)
    const label = today.locator('g')
    await expect(label).toHaveCSS('opacity', '0')
    await today.locator('rect').first().hover() // the day's slot; the hidden label sits outside it
    await expect(label).toHaveCSS('opacity', '1')
    await expect(label).toContainText('Hoy, hasta ahora')
  })
})
