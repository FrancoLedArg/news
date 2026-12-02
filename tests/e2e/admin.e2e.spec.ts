import { test, expect } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import type { Reading } from '../../src/payload-types.js'
import { login, loginCode } from '../helpers/login'
import { restoreReadings } from '../helpers/readings'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

const offStaff = { name: 'Sin acceso e2e', email: 'e2e-staff-off@example.com', access: false }
const byOffEmail = { email: { equals: offStaff.email } }
const linkFor = (email: string, code: string) =>
  `/admin/login#${new URLSearchParams({ email, code })}`

test.describe('Admin', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'staff', where: byOffEmail })
    await payload.create({ collection: 'staff', data: offStaff })
  })
  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'staff', where: byOffEmail })
    await cleanupTestStaff()
  })

  test('the login page asks for an email, with no password', async ({ page }) => {
    await page.goto('/admin/login')
    await expect(page.getByRole('heading', { name: 'Ingresar al panel' })).toBeVisible()
    await expect(page.getByLabel('Correo electrónico')).toBeVisible()
    await expect(page.locator('input[type="password"]')).toHaveCount(0)
  })

  test('staff log in with the code and stay logged in after a reload', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.reload()
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.locator('span[title="Dashboard"]').first()).toBeVisible()
  })

  test('the emailed link logs in, once', async ({ page, browser }) => {
    const link = linkFor(testStaff.email, await loginCode(testStaff.email))
    await page.goto(link)
    await page.waitForURL(/\/admin$/)

    const other = await (await browser.newContext()).newPage()
    await other.goto(link)
    await expect(other.getByText('El código no sirve o ya venció. Pida otro.')).toBeVisible()
  })

  test('after login it never leaves the site, even with a tab in the redirect', async ({
    page,
  }) => {
    const code = await loginCode(testStaff.email)
    await page.goto(
      `/admin/login?redirect=/%09/example.org#${new URLSearchParams({ email: testStaff.email, code })}`,
    )
    await page.waitForURL(/localhost:\d+\/admin/)
    await expect(page.locator('span[title="Dashboard"]').first()).toBeVisible()
  })

  test('a wrong code is refused', async ({ page }) => {
    await page.goto('/admin/login')
    await page.fill('#field-email', testStaff.email)
    await page.getByRole('button', { name: 'Enviar enlace' }).click()
    await expect(page.getByText('Enviar otro código en 0:')).toBeVisible()
    await page.getByLabel('Código de 6 cifras').fill('000000')
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page.getByText('El código no sirve o ya venció. Pida otro.')).toBeVisible()
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test('staff with Acceso off cannot log in', async ({ page }) => {
    await page.goto(linkFor(offStaff.email, await loginCode(offStaff.email)))
    await expect(page.getByText('Esta cuenta no tiene acceso al panel.')).toBeVisible()
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/login/)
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
