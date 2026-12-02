import { test, expect } from '@playwright/test'
import { readFile } from 'fs/promises'
import path from 'path'
import { getPayload } from 'payload'
import sharp from 'sharp'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

// Selectors are ids, classes and our own words, so they hold when Payload's own words change language.
const stamp = Date.now()
const marker = `form e2e ${stamp}`

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

// A 4:3 photo, blue with a red band across its top tenth: the 16:9 cut shows the band only when moved to the top.
async function bandedPhoto() {
  const [width, height] = [4000, 3000]
  const band = await sharp({
    create: { width, height: 300, channels: 3, background: { r: 220, g: 30, b: 30 } },
  })
    .png()
    .toBuffer()
  const data = await sharp({
    create: { width, height, channels: 3, background: { r: 30, g: 90, b: 160 } },
  })
    .composite([{ input: band, top: 0, left: 0 }])
    .jpeg()
    .toBuffer()
  return { data, mimetype: 'image/jpeg', name: `banda-${stamp}.jpg`, size: data.length }
}

// The colour of the top-left pixel of the image's 640×360 card, the 16:9 cut Payload made.
async function cardTopColour(id: number) {
  const payload = await getPayload({ config })
  const image = await payload.findByID({ collection: 'images', id })
  // Read the bytes each time: sharp caches files it opened by path.
  const file = await readFile(path.resolve('media', image.sizes!.card!.filename!))
  const { data } = await sharp(file)
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .raw()
    .toBuffer({
      resolveWithObject: true,
    })
  return data[0]! > 150 && data[2]! < 100 ? 'red' : 'blue'
}

test.describe('Post form', () => {
  test.beforeAll(seedTestStaff)
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('the "Falta" box jumps to each missing field; the "i" window draws the post as typed', async ({
    page,
  }) => {
    const payload = await getPayload({ config })
    const title = `Una nota ${marker}`
    const { id } = await payload.create({ collection: 'posts', data: { title }, draft: true })
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${id}`)

    const missing = page.locator('.post-missing')
    await expect(missing.locator('button')).toHaveText(['Categorías', 'Bajada', 'Imagen principal'])
    await missing.getByRole('button', { name: 'Bajada' }).click()
    await expect(page.locator('#field-summary')).toBeFocused()
    await page.keyboard.type('Una bajada')
    await expect(missing.locator('button')).toHaveText(['Categorías', 'Imagen principal'])

    // Epígrafe and Crédito de la foto are optional: they never show up in it.
    await expect(missing).not.toContainText('Epígrafe')
    await expect(missing).not.toContainText('Crédito')

    await page.getByRole('button', { name: 'Dónde sale: Título' }).click()
    const window = page.getByRole('dialog', { name: 'Dónde sale: Título' })
    await expect(window).toBeVisible()
    await expect(window.locator('figcaption')).toHaveText(['Nota', 'Portada', 'Al compartir'])
    await expect(window.locator('.sheet__on')).toHaveCount(3)
    await expect(window.locator('.sheet__on').first()).toHaveText(title)
    await page.keyboard.press('Escape')
    await expect(window).toBeHidden()

    await expect(page.locator('.post-info')).toContainText(`Escrita por ${testStaff.name}`)
    await expect(page.locator('.post-info')).toContainText('Sin publicar')
    await expect(page.locator('.status__value')).toHaveText('Borrador')
  })

  test('the status says Publicada, and Pendiente once a live post has changes not yet on the site', async ({
    page,
  }) => {
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt: `Estado ${marker}` },
      file: await bandedPhoto(),
    })
    const category = await payload.create({ collection: 'categories', data: { name: marker } })
    try {
      const { id } = await payload.create({
        collection: 'posts',
        data: {
          title: `Estado ${marker}`,
          summary: 'Bajada',
          coverImage: image.id,
          categories: [category.id],
          _status: 'published',
        },
      })
      await login({ page, user: testStaff })
      await page.goto(`/admin/collections/posts/${id}`)
      await expect(page.locator('.status__value')).toHaveText('Publicada')

      await payload.update({
        collection: 'posts',
        id,
        data: { summary: 'Bajada nueva', _status: 'draft' },
        draft: true,
      })
      await page.reload()
      await expect(page.locator('.status__value')).toHaveText('Pendiente')
    } finally {
      await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
      await payload.delete({ collection: 'categories', where: { name: { equals: marker } } })
    }
  })

  test('dragging the main photo sets its punto focal, and the 16:9 cut follows', async ({
    page,
  }) => {
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt: `Foto ${marker}` },
      file: await bandedPhoto(),
    })
    const { id } = await payload.create({
      collection: 'posts',
      data: { title: `Con foto ${marker}`, coverImage: image.id },
      draft: true,
    })
    // Centred, the cut starts below the band.
    expect(await cardTopColour(image.id)).toBe('blue')

    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${id}`)
    await expect(page.locator('#field-coverAlt')).toHaveValue(`Foto ${marker}`)
    const crop = page.locator('.cover-photo__crop')
    await crop.scrollIntoViewIfNeeded()
    const box = (await crop.boundingBox())!
    // The photo is a third taller than the box: dragging it down by that much shows its top.
    const saved = page.waitForResponse(
      (r) =>
        r.url().includes(`/api/images/${image.id}`) && r.request().method() === 'PATCH' && r.ok(),
    )
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height, { steps: 5 })
    await page.mouse.up()
    await saved

    const after = await payload.findByID({ collection: 'images', id: image.id })
    expect(after.focalY).toBe(38)
    expect(after.focalX).toBe(50)
    expect(await cardTopColour(image.id)).toBe('red')
  })
})
