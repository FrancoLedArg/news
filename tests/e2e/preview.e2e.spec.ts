import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const marker = `e2e ${stamp}`
const title = `Borrador ${marker}`
const slug = `borrador-e2e-${stamp}`
const publishedTitle = `Nota publicada ${marker}`
const hiddenTitle = `Borrador con categoría ${marker}`
const bar = 'Vista previa: está viendo el último borrador guardado'

let publishedId: number
let publishedSlug: string
let categorySlug: string

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
  await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

// Autosave saves the draft a moment after a change; call this right after changing a field.
async function saveDraft(page: Page) {
  await page.waitForResponse(
    (r) => r.url().includes('/api/posts') && r.url().includes('autosave=true') && r.ok(),
  )
}

// "Ver la página completa" in the post form's "Vista previa" tab opens the preview route in a new tab of the same
// (logged-in) browser.
async function openPreview(page: Page) {
  await page.getByRole('button', { name: 'Vista previa', exact: true }).click()
  const [tab] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('link', { name: 'Ver la página completa' }).click(),
  ])
  await tab.waitForLoadState()
  return tab
}

const hasPreviewCookie = async (context: BrowserContext) =>
  (await context.cookies()).some((c) => c.name === '__prerender_bypass')

test.describe('Draft preview', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt: `Portada ${marker}` },
      file: await testImageFile({ width: 2000, height: 1125 }),
    })
    const category = await payload.create({
      collection: 'categories',
      data: { name: `Sección ${marker}` },
    })
    categorySlug = category.slug!
    const published = await payload.create({
      collection: 'posts',
      data: {
        title: publishedTitle,
        highlight: publishedTitle.split(' ')[0],
        summary: 'Bajada publicada',
        coverImage: image.id,
        categories: [category.id],
        _status: 'published',
      },
    })
    publishedId = published.id
    publishedSlug = published.slug!
    await payload.create({
      collection: 'posts',
      data: { title: hiddenTitle, categories: [category.id], _status: 'draft' },
      draft: true,
    })
  })
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('staff preview a saved draft; leaving or logging out ends the preview', async ({
    page,
    browser,
  }) => {
    const reader = await (await browser.newContext()).newPage()
    await login({ page, user: testStaff })

    await page.goto('/admin/collections/posts/create')
    // Autosave creates the draft as soon as the form opens.
    await expect(page).toHaveURL(/\/admin\/collections\/posts\/\d+/)
    await page.fill('#field-title', title)
    await page.fill('#field-summary', 'Bajada del borrador')
    await saveDraft(page)

    let preview = await openPreview(page)
    await expect(preview).toHaveURL(`/nota/${slug}`)
    await expect(preview.getByRole('heading', { level: 1 })).toHaveText(title)
    await expect(preview.getByText('Bajada del borrador')).toBeVisible()
    await expect(preview.getByRole('status')).toContainText(bar)

    await test.step('readers get the 404', async () => {
      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()
    })

    await test.step('"Salir" shows the page readers see: the 404 for a draft', async () => {
      await preview.getByRole('button', { name: 'Salir' }).click()
      await expect(preview.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()
      await expect(preview.getByText(bar)).toBeHidden()
      expect(await hasPreviewCookie(page.context())).toBe(false)
      await preview.close()
    })

    await test.step('after logging out, a reload shows the normal page and ends the preview', async () => {
      preview = await openPreview(page)
      await expect(preview.getByRole('status')).toContainText(bar)
      await page.goto('/admin/logout')
      await page.waitForURL(/\/admin\/login/)
      await preview.reload()
      await expect(preview.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()
      await expect(preview.getByText(bar)).toBeHidden()
      await expect.poll(() => hasPreviewCookie(page.context())).toBe(false)
    })
  })

  test("staff preview a published post's newer draft; readers and lists keep the published version", async ({
    page,
    browser,
  }) => {
    const reader = await (await browser.newContext()).newPage()
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${publishedId}`)
    await page.fill('#field-summary', 'Bajada en borrador')
    await saveDraft(page)

    const preview = await openPreview(page)
    await expect(preview).toHaveURL(`/nota/${publishedSlug}`)
    await expect(preview.getByText('Bajada en borrador')).toBeVisible()
    await reader.goto(`/nota/${publishedSlug}`)
    await expect(reader.getByText('Bajada publicada')).toBeVisible()

    await test.step('a new save shows on reload', async () => {
      await page.getByRole('button', { name: 'Edición', exact: true }).click()
      await page.fill('#field-summary', 'Bajada cambiada')
      await saveDraft(page)
      await preview.reload()
      await expect(preview.getByText('Bajada cambiada')).toBeVisible()
    })

    await test.step('Home and the category page list only published posts', async () => {
      for (const path of ['/', `/categoria/${categorySlug}`]) {
        await preview.goto(path)
        await expect(preview.getByRole('status')).toContainText(bar)
        await expect(preview.getByRole('heading', { name: publishedTitle })).toBeVisible()
        await expect(preview.getByRole('heading', { name: hiddenTitle })).toBeHidden()
      }
    })

    await test.step('"Salir" shows the published post', async () => {
      await preview.goto(`/nota/${publishedSlug}`)
      await preview.getByRole('button', { name: 'Salir' }).click()
      await expect(preview.getByText('Bajada publicada')).toBeVisible()
      await expect(preview.getByText(bar)).toBeHidden()
    })
  })

  test('the preview route refuses a wrong secret, a logged-out browser and other sites', async ({
    page,
    browser,
  }) => {
    const secret = process.env.PREVIEW_SECRET!
    const url = (path: string, previewSecret: string) =>
      `/preview?${new URLSearchParams({ path, previewSecret })}`

    const stranger = await browser.newContext()
    const loggedOut = await stranger.request.get(url(`/nota/${publishedSlug}`, secret), {
      maxRedirects: 0,
    })
    expect(loggedOut.status()).toBe(403)
    expect(await hasPreviewCookie(stranger)).toBe(false)

    await login({ page, user: testStaff })
    for (const [path, previewSecret] of [
      [`/nota/${publishedSlug}`, 'wrong'],
      ['//example.com', secret],
      ['/\\example.com', secret],
    ]) {
      // Start each refusal already in preview, so it shows the refusal also turns preview off.
      await page.request.get(url(`/nota/${publishedSlug}`, secret), { maxRedirects: 0 })
      expect(await hasPreviewCookie(page.context())).toBe(true)
      const response = await page.request.get(url(path, previewSecret), { maxRedirects: 0 })
      expect(response.status()).toBe(403)
      expect(await hasPreviewCookie(page.context())).toBe(false)
    }
  })
})
