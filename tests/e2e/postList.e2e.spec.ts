import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const marker = `e2e listado ${stamp}`
const title = (name: string) => `${name} ${marker}`
let publishedSlug: string

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
  await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

// The shared database has other posts, so the list is narrowed to this file's posts with the title search.
const openList = (page: Page) =>
  page.goto(`/admin/collections/posts?search=${encodeURIComponent(marker)}`)
const row = (page: Page, name: string) => page.locator('tbody tr').filter({ hasText: title(name) })

test.describe('Admin post list', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt: title('Foto') },
      file: await testImageFile({ width: 1600, height: 900 }),
    })
    const category = await payload.create({
      collection: 'categories',
      data: { name: title('Cat') },
    })
    const ready = { summary: 'Bajada', coverImage: image.id, categories: [category.id] }
    await payload.create({ collection: 'posts', data: { title: title('Borrador') }, draft: true })
    const published = await payload.create({
      collection: 'posts',
      data: { title: title('Publicada'), ...ready, _status: 'published' },
    })
    publishedSlug = published.slug!
    const pending = await payload.create({
      collection: 'posts',
      data: { title: title('Pendiente'), ...ready, _status: 'published' },
    })
    await payload.update({
      collection: 'posts',
      id: pending.id,
      data: { summary: 'Bajada sin publicar' },
      draft: true,
    })
  })

  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('shows each post with its Estado, filters by Estado, and links live posts to the site', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    await openList(page)

    await expect(row(page, 'Borrador').locator('.post-status')).toHaveText('Borrador')
    await expect(row(page, 'Pendiente').locator('.post-status')).toHaveText('Pendiente')
    await expect(row(page, 'Publicada').locator('.post-status')).toHaveText('Publicada')

    await expect(row(page, 'Borrador').locator('.cell-publishedAt')).toHaveText('—')
    await expect(row(page, 'Borrador').getByRole('link', { name: 'Ver en el sitio' })).toHaveCount(
      0,
    )
    const view = row(page, 'Publicada').getByRole('link', { name: 'Ver en el sitio' })
    await expect(view).toHaveAttribute('href', `/nota/${publishedSlug}`)
    await expect(view).toHaveAttribute('target', '_blank')

    await page.locator('.post-filters #field-estado').click()
    await page.getByRole('option', { name: 'Pendientes' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(row(page, 'Pendiente')).toBeVisible()
  })

  test('the selection bar only offers Eliminar, which moves a live post to the Papelera and off the site', async ({
    page,
    browser,
  }) => {
    await login({ page, user: testStaff })
    await openList(page)
    await row(page, 'Publicada').locator('.cell-_select input').check()

    // Payload's bulk Edit, Publish and Unpublish have no class of their own; this fails if they show up again.
    const bar = page.locator('.list-selection')
    await expect(bar.locator('button:visible')).toHaveCount(2)
    await expect(bar.locator('#select-all-across-pages')).toBeVisible()
    await expect(bar.locator('.delete-documents__toggle')).toBeVisible()

    await bar.locator('.delete-documents__toggle').click()
    const box = page.getByRole('dialog')
    await expect(page.locator('.delete-documents__checkbox')).toBeAttached()
    await expect(page.locator('.delete-documents__checkbox')).toBeHidden()
    await box.locator('#confirm-action').click()
    await expect(row(page, 'Publicada')).toHaveCount(0)

    const reader = await (await browser.newContext()).newPage()
    await reader.goto(`/nota/${publishedSlug}`)
    await expect(reader.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()

    await page.goto(`/admin/collections/posts/trash?search=${encodeURIComponent(marker)}`)
    await expect(row(page, 'Publicada')).toBeVisible()

    // The admin is Spanish only, so the Papelera words staff use (#105) show.
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    await expect(page.locator('#trash-view-pill')).toHaveText('Papelera')
    await expect(page.locator('#empty-trash-button')).toHaveAccessibleName(
      'Vaciar la papelera de Notas',
    )
    await row(page, 'Publicada').locator('.cell-_select input').check()
    await bar.locator('.delete-documents__toggle').click()
    await expect(page.getByRole('dialog')).toContainText('eliminar para siempre')
  })
})
