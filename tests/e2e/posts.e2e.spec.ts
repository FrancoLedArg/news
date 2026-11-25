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
  await payload.delete({ collection: 'posts', where: { title: { like: `e2e ${stamp}` } } })
  await payload.delete({ collection: 'categories', where: { name: { equals: category } } })
  await payload.delete({ collection: 'staff', where: { email: { equals: newStaffEmail } } })
  await payload.delete({ collection: 'images', where: { alt: { like: `e2e ${stamp}` } } })
}

// Runs a change and waits for the autosave it triggers.
async function autosaved(page: Page, change: () => Promise<unknown>) {
  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/posts') && r.url().includes('autosave=true') && r.ok(),
  )
  await change()
  await saved
}

// Uploads a photo (by default a large phone-sized one) through the admin's "Crear" image drawer.
async function uploadImage(page: Page, alt: string, size = { width: 4000, height: 3000 }) {
  const { data, mimetype, name } = await testImageFile(size)
  const drawer = page.locator('.drawer').filter({ hasText: 'Creando Imagen' })
  await drawer.locator('input[type=file]').setInputFiles({ name, mimeType: mimetype, buffer: data })
  await drawer.locator('#field-alt').fill(alt)
  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/images') && r.request().method() === 'POST' && r.ok(),
  )
  await drawer.getByRole('button', { name: 'Guardar', exact: true }).click()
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
  await page.getByRole('button', { name: 'Publicar cambios' }).click()
  await saved
}

const missingList = (page: Page) => page.getByRole('status').filter({ hasText: 'Falta:' })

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
    await page.fill('#field-password', 'e2e-test-password')
    await page.fill('#field-confirm-password', 'e2e-test-password')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByText('El siguiente campo es inválido: Nombre')).toBeVisible()

    await page.fill('#field-name', 'Staff nuevo')
    // The admin re-validates the form a moment after typing; saving before that is refused.
    await expect(page.getByText('Este campo es obligatorio.')).toBeHidden()
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/collections\/staff\/\d+/)
  })

  test('the title and Bajada count characters; too long, or a photo under 2000 px, is refused', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/posts/create')
    await expect(page).toHaveURL(/\/admin\/collections\/posts\/\d+/)
    const long = `Larga e2e ${stamp} `.padEnd(81, 'x')
    await autosaved(page, () => page.fill('#field-title', long))
    await expect(page.getByText('81 / 80 caracteres')).toBeVisible()
    await page.fill('#field-summary', 'Una bajada corta')
    await expect(page.getByText('16 / 200 caracteres')).toBeVisible()
    await expect(missingList(page)).toContainText('Título: tiene 81 caracteres; el máximo es 80.')

    await page.locator('#field-coverImage').getByRole('button', { name: 'Crear' }).click()
    await uploadImage(page, `Foto chica e2e ${stamp}`, { width: 1500, height: 1000 })
    await expect(missingList(page)).toContainText(
      'Imagen principal: debe tener al menos 2000 px de ancho; esta tiene 1500 px.',
    )

    // A Cita with the quote but not who said it.
    await page.locator('[data-lexical-editor="true"]').click()
    await page.keyboard.type('/cita')
    await page.getByRole('option', { name: 'Cita', exact: true }).click()
    await page.getByLabel('Frase').fill('Vamos a ganar')
    await expect(missingList(page)).toContainText(
      'Texto: cada Cita necesita la frase y quién la dijo.',
    )

    await page.getByRole('button', { name: 'Publicar cambios' }).click()
    await expect(
      page.getByText('Cada Cita necesita la frase y quién la dijo.', { exact: true }),
    ).toBeVisible()
    await expect(
      page.getByText('Este valor debe tener una longitud máxima de 80 caracteres.'),
    ).toBeVisible()
    await expect(
      page.getByText(
        'La imagen principal debe tener al menos 2000 px de ancho; esta tiene 1500 px.',
      ),
    ).toBeVisible()
  })

  test('staff write, publish, fix, unpublish and delete a post that readers see', async ({
    page,
    browser,
  }) => {
    const reader = await (await browser.newContext()).newPage()
    await login({ page, user: testStaff })

    await test.step('create a category', async () => {
      await page.goto('/admin/collections/categories/create')
      await page.fill('#field-name', category)
      await page.getByRole('button', { name: 'Guardar', exact: true }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/categories\/\d+/)
    })

    await test.step('a draft with only a title is not on the site', async () => {
      // Autosave creates the draft as soon as the form opens, then keeps saving it.
      await page.goto('/admin/collections/posts/create')
      await expect(page).toHaveURL(/\/admin\/collections\/posts\/\d+/)
      await autosaved(page, () => page.fill('#field-title', title))
      await expectNotFound(reader)
    })

    await test.step('publishing without summary, cover image and category is refused, naming them', async () => {
      const missing = missingList(page)
      for (const item of ['Palabra resaltada', 'Bajada', 'Imagen principal', 'Categorías'])
        await expect(missing.getByRole('listitem').filter({ hasText: item })).toHaveCount(1)
      await page.getByRole('button', { name: 'Publicar cambios' }).click()
      const toast = page
        .getByRole('listitem')
        .filter({ hasText: 'Los siguientes campos son inválidos' })
      await expect(toast).toContainText('Bajada')
      await expect(toast).toContainText('Imagen principal')
      await expect(toast).toContainText('Categorías')
      await expectNotFound(reader)
    })

    await test.step('a complete post is published and readable', async () => {
      await page.fill('#field-highlight', 'Nota')
      await page.fill('#field-summary', 'Una bajda con error')
      await page.locator('#field-coverImage').getByRole('button', { name: 'Crear' }).click()
      await uploadImage(page, coverAlt)
      await page.fill('#field-coverCaption', `Epígrafe e2e ${stamp}`)
      await page.locator('#field-categories').click()
      await page.getByRole('option', { name: category }).click()
      const body = page.locator('[data-lexical-editor="true"]')
      await body.click()
      await page.keyboard.type('## Un subtítulo')
      await page.keyboard.press('Enter')
      await page.keyboard.type('/subir')
      await page.getByRole('option', { name: 'Subir' }).click()
      await page.locator('.list-header__create-new-button').click()
      await uploadImage(page, bodyAlt)
      // The editor leaves an empty paragraph after the image.
      await body.locator('p').last().click()
      await page.keyboard.type('Texto con **negrita** ')
      await page.keyboard.type('y [un enlace](https://example.com) ')
      await expect(missingList(page)).toBeHidden()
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

    await test.step('the cover photo and its caption show on top, as the large size made at upload', async () => {
      const cover = reader.getByRole('img', { name: coverAlt })
      await expect(cover).toBeVisible()
      await expect(reader.locator('figcaption')).toHaveText(`Epígrafe e2e ${stamp}`)
      await expectBefore(cover, reader.getByRole('heading', { level: 1 }))
      // The 4000×3000 upload is served as the 2000-wide WebP made at upload, not the original.
      await expect(cover).toHaveAttribute('src', /-2000x1500\.webp$/)
      expect(await cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2000)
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
      await page.fill('#field-highlight', 'Título nuevo')
      await publish(page)
      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { level: 1 })).toHaveText(
        `Título nuevo e2e ${stamp}`,
      )
    })

    await test.step('unpublishing hides the post, publishing again brings it back', async () => {
      await page.locator('.doc-controls__popup button').click()
      await page.getByRole('button', { name: 'Despublicar' }).click()
      await page.getByRole('button', { name: 'Confirmar' }).click()
      await expect(page.getByText('Sin publicar exitosamente')).toBeVisible()
      await expectNotFound(reader)

      await publish(page)
      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { level: 1 })).toHaveText(
        `Título nuevo e2e ${stamp}`,
      )
    })

    await test.step('deleting removes the post from the site', async () => {
      await page.locator('.doc-controls__popup button').click()
      await page.locator('#action-delete').click()
      await page.getByRole('button', { name: 'Confirmar' }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/posts(\?|$)/)
      await expectNotFound(reader)
    })
  })
})
