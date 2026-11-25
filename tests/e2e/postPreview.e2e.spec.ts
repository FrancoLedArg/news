import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const marker = `vista e2e ${stamp}`
const title = `Borrador ${marker}`

// Every place the post appears, as the "Vista previa" tab labels them.
const places = [
  'Tapa',
  'Lo último: tarjeta grande',
  'Lo último: tarjeta vertical',
  'Lo último: foto pegada',
  'Lo último: afiche rojo',
  'Lo último: tarjeta chica',
  'Lo último: afiche negro',
  'Lo último: línea corta',
  'Del archivo',
  'Más para leer',
  'Arriba de la nota',
  'Link en WhatsApp',
]

let postId: number
let imageId: number

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
  await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

const preview = (page: Page) => page.frameLocator('iframe[title="La nota en el sitio"]')
const place = (page: Page, name: string) => preview(page).getByRole('region', { name, exact: true })
const photo = (page: Page, name: string) =>
  place(page, name).getByRole('img', { name: `Portada ${marker}` })

async function openPreviewTab(page: Page) {
  await page.getByRole('button', { name: 'Vista previa', exact: true }).click()
  await expect(place(page, 'Tapa')).toBeVisible()
}

test.describe('The post form\'s "Vista previa"', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt: `Portada ${marker}` },
      file: await testImageFile({ width: 2000, height: 1125 }),
    })
    imageId = image.id
    const category = await payload.create({
      collection: 'categories',
      data: { name: `Sección ${marker}` },
    })
    // A draft with everything but the Palabra resaltada.
    const post = await payload.create({
      collection: 'posts',
      data: {
        title,
        summary: `Bajada ${marker}`,
        coverImage: image.id,
        categories: [category.id],
        _status: 'draft',
      },
      draft: true,
    })
    postId = post.id
  })
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('typing the title updates every place without saving', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${postId}`)
    // No saves: whatever the preview shows comes from the form itself.
    await page.route('**/api/posts/**', (route) =>
      route.request().method() === 'GET' ? route.continue() : route.abort(),
    )
    const typed = `Título nuevo ${marker}`
    await page.fill('#field-title', typed)
    await openPreviewTab(page)
    for (const name of places) await expect(place(page, name)).toContainText(typed)
    // The "Falta: …" list stays above both tabs.
    await expect(page.getByRole('status').filter({ hasText: 'Falta:' })).toBeVisible()
  })

  test('with no Palabra resaltada, the cover and the post page say so', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${postId}`)
    await openPreviewTab(page)
    await expect(place(page, 'Tapa')).toContainText('Falta: Palabra resaltada')
    await expect(place(page, 'Arriba de la nota')).toContainText('Falta: Palabra resaltada')
    await expect(place(page, 'Lo último: tarjeta grande')).not.toContainText('Falta')
  })

  test('the places are only a picture: hover and focus never reach them', async ({ page }) => {
    // No sweep animation, so a hover would show at once.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${postId}`)
    await openPreviewTab(page)
    const card = place(page, 'Lo último: tarjeta grande')
    const link = card.getByRole('link', { name: title })
    const sweep = card.getByText(title, { exact: true })
    await link.scrollIntoViewIfNeeded()

    const box = (await link.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    // The highlighter stays put: the headline's sweep never starts.
    await expect(sweep).toHaveCSS('background-size', '0% 100%')
    await link.focus()
    await expect(link).not.toBeFocused()
  })

  test('the places use the site look, and moving the focus point moves every photo', async ({
    page,
  }) => {
    const payload = await getPayload({ config })
    // What "Editar imagen" saves when staff move the focus point.
    const image = await payload.update({
      collection: 'images',
      id: imageId,
      data: { focalX: 20, focalY: 80 },
    })
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${postId}`)
    await openPreviewTab(page)

    const heading = place(page, 'Tapa').getByRole('heading', { name: title })
    await expect(heading).toHaveCSS('font-family', /Archivo Black/)
    for (const name of ['Tapa', 'Lo último: foto pegada', 'Arriba de la nota'])
      await expect(photo(page, name)).toHaveCSS('object-position', '20% 80%')
    // Fixed crops are cut again around the new point, into new files.
    await expect(photo(page, 'Lo último: tarjeta grande')).toHaveAttribute(
      'src',
      image.sizes!.wide!.url!,
    )
    // The archive photo is decorative (alt=""), so it has no img role to find it by.
    await expect(place(page, 'Del archivo').locator('img')).toHaveAttribute(
      'src',
      image.sizes!.square!.url!,
    )
  })

  test('"Ver la página completa" opens the draft\'s real page; the top button is gone', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${postId}`)
    await expect(page.getByRole('link', { name: 'Vista previa' })).toHaveCount(0)
    await openPreviewTab(page)
    const [tab] = await Promise.all([
      page.context().waitForEvent('page'),
      page.getByRole('link', { name: 'Ver la página completa' }).click(),
    ])
    await tab.waitForLoadState()
    await expect(tab.getByRole('heading', { level: 1 })).toHaveText(title)
  })
})
