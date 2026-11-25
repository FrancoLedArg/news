import { test, expect } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { runDate } from '../helpers/runDate'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const marker = `e2e inicio ${stamp}`

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } } })
  await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

test.describe('Staff start page and menu', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt: `Logo ${marker}` },
      file: await testImageFile({ width: 600, height: 600 }),
    })
    await payload.create({
      collection: 'posts',
      data: { title: `Borrador ${marker}` },
      draft: true,
    })
    const ad = (advertiser: string, ends: number) =>
      payload.create({
        collection: 'blocks',
        data: {
          type: 'ad',
          advertiser: `${advertiser} ${marker}`,
          image: image.id,
          startDate: runDate(-3),
          endDate: runDate(ends),
          location: 'side',
        },
      })
    await ad('Vence pronto', 2)
    await ad('Vence lejos', 30)
  })
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('shows the work to continue and the ads ending this week', async ({ page }) => {
    await login({ page, user: testStaff })
    await expect(page.getByRole('link', { name: 'Escribir una nota nueva' })).toBeVisible()
    await expect(
      page
        .getByRole('region', { name: 'Borradores' })
        .getByRole('link', { name: `Borrador ${marker}` }),
    ).toBeVisible()
    const ending = page.getByRole('region', { name: 'Publicidad que vence esta semana' })
    await expect(ending.getByRole('link', { name: `Vence pronto ${marker}` })).toBeVisible()
    await expect(ending.getByText('Vence en 2 días')).toBeVisible()
    await expect(ending.getByRole('link', { name: `Vence lejos ${marker}` })).toHaveCount(0)
  })

  test('the menu stays open on a laptop, grouped by job', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 800 })
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/posts')
    const nav = page.locator('.nav')
    await expect(page.locator('.nav--nav-open')).toBeVisible()
    for (const group of ['Contenido', 'Publicidad', 'Ajustes']) {
      await expect(nav.getByText(group, { exact: true })).toBeVisible()
    }
    await expect(nav.getByRole('link', { name: 'Mapa de publicidad' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Clima y dólar' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Bloques' })).toHaveCount(0)
  })

  test('"¿Dónde sale?" next to a post field explains where it shows', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/posts/create')
    await expect(page).toHaveURL(/\/admin\/collections\/posts\/\d+/)
    await page
      .locator('.fi')
      .filter({ hasText: 'Epígrafe' })
      .getByRole('button', { name: '¿Dónde sale?' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Dónde sale en el sitio' })
    await expect(dialog).toContainText('los lectores de pantalla lo leen')
    // Drawn with the site's own post page top.
    await expect(
      dialog
        .frameLocator('iframe[title="La nota en el sitio"]')
        .getByRole('region', { name: 'Arriba de la nota' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Dónde sale en el sitio' })).toHaveCount(0)
  })
})
