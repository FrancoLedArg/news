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
const bar = 'Vista previa: se muestra el último borrador guardado'

let publishedId: number
let publishedSlug: string
let categorySlug: string

async function cleanup() {
  const payload = await getPayload({ config })
  // "Nueva nota" saves an empty post and autosave fills only its draft, so look the title up in the drafts.
  const { docs } = await payload.find({
    collection: 'posts',
    where: { title: { like: marker } },
    draft: true,
    trash: true,
    limit: 0,
    select: {},
  })
  const ids = docs.map((doc) => doc.id)
  await payload.delete({ collection: 'posts', where: { id: { in: ids } }, trash: true })
  await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

// Posts save themselves while staff type (#108): fills a field and waits for the autosave that carries it.
async function typeAndAutosave(page: Page, selector: string, text: string) {
  const saved = page.waitForResponse(
    (r) =>
      r.url().includes('/api/posts/') &&
      r.request().method() === 'PATCH' &&
      !!r.request().postData()?.includes(text) &&
      r.ok(),
  )
  await page.fill(selector, text)
  await saved
}

// The admin's "Vista previa" button opens the preview route in a new tab of the same (logged-in) browser.
async function openPreview(page: Page) {
  const [tab] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('link', { name: 'Vista previa' }).click(),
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
      file: await testImageFile({ width: 1600, height: 900 }),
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

    // "Nueva nota" starts a saved draft right away (autosave), so it opens on its own address.
    await page.goto('/admin/collections/posts/create')
    await expect(page).toHaveURL(/\/admin\/collections\/posts\/\d+$/)
    const id = page.url().split('/').pop()
    await typeAndAutosave(page, '#field-title', title)
    await typeAndAutosave(page, '#field-summary', 'Bajada del borrador')

    let preview = await openPreview(page)
    await expect(preview).toHaveURL(`/nota/${slug}?editar=${id}`)
    await expect(preview.getByRole('heading', { level: 1 })).toHaveText(title)
    await expect(preview.getByText('Bajada del borrador')).toBeVisible()
    await expect(preview.getByRole('status')).toContainText(bar)

    await test.step('readers get the 404', async () => {
      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()
    })

    await test.step('"Volver a editar" goes back to the post in the admin', async () => {
      await expect(preview.getByRole('link', { name: 'Volver a editar' })).toHaveAttribute(
        'href',
        `/admin/collections/posts/${id}`,
      )
    })

    await test.step('"Salir" ends the preview and goes to Home as readers see it', async () => {
      await preview.getByRole('button', { name: 'Salir' }).click()
      await expect(preview).toHaveURL('/')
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
    await typeAndAutosave(page, '#field-summary', 'Bajada en borrador')

    const preview = await openPreview(page)
    await expect(preview).toHaveURL(`/nota/${publishedSlug}?editar=${publishedId}`)
    await expect(preview.getByText('Bajada en borrador')).toBeVisible()
    await reader.goto(`/nota/${publishedSlug}`)
    await expect(reader.getByText('Bajada publicada')).toBeVisible()

    await test.step('a new save shows on reload', async () => {
      await typeAndAutosave(page, '#field-summary', 'Bajada cambiada')
      await preview.reload()
      await expect(preview.getByText('Bajada cambiada')).toBeVisible()
    })

    await test.step('Home and the category page list only published posts, and count no visit', async () => {
      const counted: string[] = []
      preview.on('request', (r) => r.url().endsWith('/count') && counted.push(preview.url()))
      for (const path of ['/', `/categoria/${categorySlug}`]) {
        await preview.goto(path)
        await expect(preview.getByRole('status')).toContainText(bar)
        await expect(preview.getByRole('heading', { name: publishedTitle })).toBeVisible()
        await expect(preview.getByRole('heading', { name: hiddenTitle })).toBeHidden()
        await preview.waitForLoadState('networkidle')
      }
      expect(counted).toEqual([])
    })

    await test.step('"Salir" goes to Home with the published post; its page shows the published version', async () => {
      // Away from the post it previews, "Volver a editar" goes to the post list.
      await preview.goto('/')
      await expect(preview.getByRole('link', { name: 'Volver a editar' })).toHaveAttribute(
        'href',
        '/admin/collections/posts',
      )
      await preview.getByRole('button', { name: 'Salir' }).click()
      await expect(preview.getByText(bar)).toBeHidden()
      await expect(preview.getByRole('heading', { name: publishedTitle })).toBeVisible()
      await preview.goto(`/nota/${publishedSlug}`)
      await expect(preview.getByText('Bajada publicada')).toBeVisible()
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
