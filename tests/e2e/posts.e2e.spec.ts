import { test, expect, type Locator, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import sharp from 'sharp'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const category = `Deportes e2e ${stamp}`
const title = `Nota e2e ${stamp}`
const slug = `nota-e2e-${stamp}`
const newStaffEmail = `e2e-new-staff-${stamp}@example.com`
const coverAlt = `Foto de portada e2e ${stamp}`
const bodyAlt = `Foto del texto e2e ${stamp}`

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({
    collection: 'posts',
    where: { title: { like: `e2e ${stamp}` } },
    trash: true,
  })
  await payload.delete({ collection: 'categories', where: { name: { equals: category } } })
  await payload.delete({ collection: 'staff', where: { email: { equals: newStaffEmail } } })
  await payload.delete({ collection: 'images', where: { alt: { like: `e2e ${stamp}` } } })
}

// Uploads a large phone-sized photo through the admin's "Create New" image drawer.
async function uploadImage(page: Page, alt: string) {
  const { data, mimetype, name } = await testImageFile({ width: 4000, height: 3000 })
  const drawer = page.locator('.drawer').filter({ hasText: 'Creating new Imagen' })
  await drawer.locator('input[type=file]').setInputFiles({ name, mimeType: mimetype, buffer: data })
  await drawer.locator('#field-alt').fill(alt)
  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/images') && r.request().method() === 'POST' && r.ok(),
  )
  await drawer.getByRole('button', { name: 'Save', exact: true }).click()
  await saved
  await expect(drawer).toBeHidden()
}

async function expectBefore(first: Locator, second: Locator) {
  const after = await first.evaluate(
    (a, b) => !!(a.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING),
    await second.elementHandle(),
  )
  expect(after).toBe(true)
}

// Waits for the save itself: a toast from an earlier save can still be on screen.
async function publish(page: Page) {
  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/posts/') && r.request().method() === 'PATCH' && r.ok(),
  )
  await page.getByRole('button', { name: 'Publish changes' }).click()
  await saved
}

async function expectNotFound(reader: Page) {
  await reader.goto(`/nota/${slug}`)
  await expect(reader.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()
}

test.describe('Posts', () => {
  test.beforeAll(seedTestStaff)
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('a staff account cannot be saved without a name', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/staff/create')
    await page.fill('#field-email', newStaffEmail)
    // Adding a person is Nombre and Correo only: no password (ADR 0009).
    await expect(page.locator('#field-password')).toHaveCount(0)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('The following field is invalid: Nombre')).toBeVisible()

    await page.fill('#field-name', 'Staff nuevo')
    // The admin re-validates the form a moment after typing; saving before that is refused.
    await expect(page.getByText('This field is required.')).toBeHidden()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page).toHaveURL(/\/admin\/collections\/staff\/\d+/)
  })

  test('staff write, publish, fix, unpublish and trash a post that readers see', async ({
    page,
    browser,
  }) => {
    const reader = await (await browser.newContext()).newPage()
    await login({ page, user: testStaff })

    await test.step('create a category', async () => {
      await page.goto('/admin/collections/categories/create')
      await page.fill('#field-name', category)
      await page.getByRole('button', { name: 'Save' }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/categories\/\d+/)
    })

    await test.step('a draft with only a title saves itself and is not on the site', async () => {
      await page.goto('/admin/collections/posts/create')
      await expect(page).toHaveURL(/\/admin\/collections\/posts\/\d+$/)
      const autosaved = page.waitForResponse(
        (r) =>
          r.url().includes('/api/posts/') &&
          r.request().method() === 'PATCH' &&
          !!r.request().postData()?.includes(title),
      )
      await page.fill('#field-title', title)
      await autosaved
      await expectNotFound(reader)
    })

    await test.step('publishing without summary, cover image and category is refused, naming them', async () => {
      await page.locator('#action-save').click()
      const toast = page.locator('.payload-toast-container')
      await expect(toast).toContainText('Bajada')
      await expect(toast).toContainText('Imagen principal')
      await expect(toast).toContainText('Categorías')
      await expectNotFound(reader)
    })

    await test.step('a complete post is published and readable', async () => {
      await page.fill('#field-summary', 'Una bajda con error')
      // The main photo uploads right in the form, once it has its Descripción (#109).
      const { data, mimetype, name } = await testImageFile({ width: 4000, height: 3000 })
      await page
        .locator('#field-coverImage input[type=file]')
        .setInputFiles({ name, mimeType: mimetype, buffer: data })
      const uploaded = page.waitForResponse(
        (r) => r.url().includes('/api/images') && r.request().method() === 'POST' && r.ok(),
      )
      await page.fill('#field-coverAlt', coverAlt)
      await uploaded
      await page.fill('#field-coverCaption', `Epígrafe e2e ${stamp}`)
      await page.fill('#field-photoCredit', `Foto: e2e ${stamp}`)
      await page.fill('#field-credits', `Texto: Martín Ríos e2e ${stamp}`)
      await page.locator('#field-categories').click()
      await page.getByRole('option', { name: category }).click()
      const body = page.locator('[data-lexical-editor="true"]')
      await body.click()
      await page.keyboard.type('## Un subtítulo')
      await page.keyboard.press('Enter')
      // Foto goes straight to the new-image form: photos come only from the computer (#109).
      await page.keyboard.type('/foto')
      await page.getByRole('option', { name: 'Foto' }).click()
      await uploadImage(page, bodyAlt)
      // The editor leaves an empty paragraph after the image.
      await body.locator('p').last().click()
      await page.keyboard.type('Texto con **negrita** ')
      await page.keyboard.type('y [un enlace](https://example.com) ')
      await publish(page)

      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { level: 1 })).toHaveText(title)
      await expect(reader.getByText('Una bajda con error')).toBeVisible()
      await expect(reader.getByText(testStaff.name)).toBeVisible()
      const today = new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'long',
        timeZone: 'America/Argentina/Buenos_Aires',
      }).format(new Date())
      await expect(reader.getByText(today)).toBeVisible()
      await expect(reader.getByRole('heading', { level: 2, name: 'Un subtítulo' })).toBeVisible()
      await expect(reader.locator('strong', { hasText: 'negrita' })).toBeVisible()
      await expect(reader.getByRole('link', { name: 'un enlace' })).toHaveAttribute(
        'href',
        'https://example.com',
      )
    })

    await test.step('the cover image and its caption show under the summary, as a smaller version', async () => {
      const cover = reader.getByRole('img', { name: coverAlt })
      await expect(cover).toBeVisible()
      await expect(reader.locator('figcaption').first()).toHaveText(
        `Epígrafe e2e ${stamp} Foto: e2e ${stamp}`,
      )
      await expect(reader.getByText(`Texto: Martín Ríos e2e ${stamp}`)).toBeVisible()
      await expectBefore(reader.getByText('Una bajda con error'), cover)
      // The 4000×3000 upload is served as the 1200-wide WebP made at upload, not the original.
      await expect(cover).toHaveAttribute('src', /-1200x900\.webp$/)
      expect(await cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1200)
    })

    await test.step('an image inside the body text shows in its place, as a smaller version', async () => {
      const image = reader.getByRole('img', { name: bodyAlt })
      await image.scrollIntoViewIfNeeded()
      await expect(image).toBeVisible()
      await expect(image).toHaveAttribute('src', /-1200x900\.webp$/)
      await expectBefore(reader.getByRole('heading', { level: 2, name: 'Un subtítulo' }), image)
      await expectBefore(image, reader.locator('strong', { hasText: 'negrita' }))
    })

    await test.step('the link preview shows title, summary and a 1200×630 cover image', async () => {
      const meta = (property: string) =>
        reader.locator(`meta[property="${property}"]`).getAttribute('content')
      expect(await meta('og:title')).toBe(title)
      expect(await meta('og:description')).toBe('Una bajda con error')
      expect(await meta('og:image:width')).toBe('1200')
      expect(await meta('og:image:height')).toBe('630')
      const image = new URL((await meta('og:image'))!)
      const file = await reader.request.get(image.pathname)
      expect(file.ok()).toBe(true)
      expect(await sharp(await file.body()).metadata()).toMatchObject({ width: 1200, height: 630 })
    })

    await test.step('a fix shows after saving', async () => {
      await page.fill('#field-summary', 'Una bajada corregida')
      await publish(page)
      await reader.reload()
      await expect(reader.getByText('Una bajada corregida')).toBeVisible()
    })

    await test.step('a new title keeps the original address', async () => {
      await page.fill('#field-title', `Título nuevo e2e ${stamp}`)
      await publish(page)
      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { level: 1 })).toHaveText(
        `Título nuevo e2e ${stamp}`,
      )
    })

    await test.step('unpublishing hides the post, publishing again brings it back', async () => {
      await page.locator('.doc-controls__popup button').click()
      await page.getByRole('button', { name: 'Unpublish' }).click()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect(page.getByText('Unpublished successfully')).toBeVisible()
      await expectNotFound(reader)

      await publish(page)
      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { level: 1 })).toHaveText(
        `Título nuevo e2e ${stamp}`,
      )
    })

    await test.step('moving it to the Papelera removes the post from the site', async () => {
      await page.locator('.doc-controls__popup button').click()
      await page.getByRole('button', { name: 'Delete' }).click()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/posts(\?|$)/)
      await expectNotFound(reader)
    })
  })
})
