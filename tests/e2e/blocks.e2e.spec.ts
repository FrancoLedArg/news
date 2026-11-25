import { test, expect, type Locator, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import type { Block } from '../../src/payload-types.js'
import { login } from '../helpers/login'
import { runDate } from '../helpers/runDate'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const marker = `e2e bloques ${stamp}`

let pages: string[]

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } } })
  await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
  await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

async function image(alt: string, size = { width: 600, height: 600 }) {
  const payload = await getPayload({ config })
  return payload.create({
    collection: 'images',
    data: { alt: `${alt} ${marker}` },
    file: await testImageFile(size),
  })
}

/** A side column ad running from today to next week. Its image, 300×300 unless given, is "Logo de <advertiser>". */
async function createAd(
  advertiser: string,
  extra: Partial<Block> = {},
  size = { width: 300, height: 300 },
) {
  const payload = await getPayload({ config })
  return payload.create({
    collection: 'blocks',
    data: {
      type: 'ad',
      advertiser: `${advertiser} ${marker}`,
      image: (await image(`Logo de ${advertiser}`, size)).id,
      startDate: runDate(0),
      endDate: runDate(7),
      location: 'side',
      ...extra,
    },
  })
}

const sideColumn = (page: Page) => page.getByRole('complementary', { name: 'Columna lateral' })
// A block's card: the list item around its label and its image, found by the image's name.
const card = (page: Page, image: RegExp) =>
  page.getByRole('listitem').filter({ has: page.getByRole('img', { name: image }) })
// Our blocks' images in site order; the database is shared, so others may show too.
const ourImages = async (where: Locator) =>
  (await where.getByRole('img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('alt'))))
    .filter((alt) => alt?.endsWith(marker))
    .map((alt) => alt!.replace(` ${marker}`, ''))

/** The "Recorte" frame: an ink border and a hard ink shadow. */
async function expectRecorte(frame: Locator) {
  await expect(frame).toHaveCSS('border-top-width', '2px')
  await expect(frame).toHaveCSS('border-top-color', 'rgb(13, 13, 13)')
  await expect(frame).toHaveCSS('box-shadow', /rgb\(13, 13, 13\) 6px 6px 0px 0px$/)
}

/** The black "Publicidad" tab at the top of an ad's frame, above its image. */
async function expectTab(frame: Locator, img: Locator) {
  const tab = frame.getByText('Publicidad', { exact: true })
  await expect(tab).toBeVisible()
  await expect(tab).toHaveCSS('background-color', 'rgb(13, 13, 13)')
  expect((await tab.boundingBox())!.y).toBeLessThan((await img.boundingBox())!.y)
}

/** The image shows whole: inside its frame and in its own shape (natural width / height), never cropped. */
async function expectWhole(frame: Locator, img: Locator, ratio: number) {
  const box = (await img.boundingBox())!
  const outer = (await frame.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(outer.x)
  expect(box.y).toBeGreaterThanOrEqual(outer.y)
  expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width)
  expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height)
  // object-fit: contain draws the whole image inside the box; with the box in the image's shape nothing is cut.
  const fit = await img.evaluate((el) => getComputedStyle(el).objectFit)
  if (fit !== 'contain') expect(box.width / box.height).toBeCloseTo(ratio, 1)
}

test.describe('Ads and promos on the site', () => {
  test.describe.configure({ mode: 'serial' })

  test.beforeAll(async () => {
    await cleanup()
    await seedTestStaff()
    const payload = await getPayload({ config })
    const category = await payload.create({
      collection: 'categories',
      data: { name: `Salud ${marker}` },
    })
    const coverImage = (await image('Portada', { width: 2000, height: 1125 })).id
    // Two posts, so Home has a "Lo último" wall beside the side column.
    const publish = (title: string) =>
      payload.create({
        collection: 'posts',
        data: {
          title: `${title} ${marker}`,
          highlight: title,
          summary: 'Bajada',
          coverImage,
          categories: [category.id],
          _status: 'published',
        },
      })
    await publish('Otra')
    const post = await publish('Nota')
    pages = ['/', `/categoria/${category.slug}`, `/nota/${post.slug}`]
  })

  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('with no side blocks showing, the news uses the full width', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await expect(sideColumn(page)).toHaveCount(0)
    const news = (await page.getByRole('heading', { name: 'Lo último' }).boundingBox())!
    expect(news.width).toBeGreaterThan(1000)
  })

  test('staff are told an ad needs run dates', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/blocks/create')
    await page.getByLabel('Anunciante').fill(`Sin fechas ${marker}`)
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(
      page.getByText('Una publicidad necesita fecha de inicio y de fin.').first(),
    ).toBeVisible()
  })

  test('an ad shows in the side column of Home, category and post pages, under "Publicidad", and opens in a new tab', async ({
    page,
    baseURL,
  }) => {
    await createAd('Farmacia Central', { link: `${baseURL}/?desde=farmacia` })
    const logo = (p: Page) => sideColumn(p).getByRole('img', { name: /Logo de Farmacia Central/ })
    for (const path of pages) {
      await page.goto(path)
      await expect(logo(page)).toBeVisible()
      const frame = card(page, /Logo de Farmacia Central/)
      await expectTab(frame, logo(page))
      await expectRecorte(frame)
      await expectWhole(frame, logo(page), 1)
    }

    const link = sideColumn(page).getByRole('link', { name: /Logo de Farmacia Central/ })
    await expect(link).toHaveAttribute('rel', 'sponsored noopener')
    const [tab] = await Promise.all([page.context().waitForEvent('page'), link.click()])
    await expect(tab).toHaveURL(/desde=farmacia/)
    await tab.close()
  })

  test('a 300×600 ad is twice as tall as a 300×300 one, and shows whole in the Recorte frame', async ({
    page,
  }) => {
    await createAd('Doble', { slots: 2 }, { width: 300, height: 600 })
    await page.setViewportSize({ width: 1280, height: 1600 })
    await page.goto('/')
    const single = card(page, /Logo de Farmacia Central/)
    const img = sideColumn(page).getByRole('img', { name: /Logo de Doble/ })
    const one = (await single.boundingBox())!
    const two = (await card(page, /Logo de Doble/).boundingBox())!
    expect(two.height / one.height).toBeCloseTo(2, 1)

    await expect(img).toHaveCSS('object-fit', 'contain')
    await expectWhole(card(page, /Logo de Doble/), img, 0.5)
    await expectRecorte(card(page, /Logo de Doble/))
    await expectTab(card(page, /Logo de Doble/), img)

    // Framed ads take the slot's width: the frame plus its shadow fill the column.
    const column = (await sideColumn(page).boundingBox())!
    expect(one.width + 6).toBeCloseTo(column.width, 0)
  })

  test('a wide banner ad shows whole in the Recorte frame, at most 300px tall, centered on a dot screen', async ({
    page,
  }) => {
    await createAd('Ancho', { location: 'banner' }, { width: 1600, height: 400 })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    const frame = card(page, /Logo de Ancho/)
    const img = frame.getByRole('img', { name: /Logo de Ancho/ })
    await expect(img).toBeVisible()
    await expectRecorte(frame)
    await expectTab(frame, img)
    await expectWhole(frame, img, 4)
    const box = (await frame.boundingBox())!
    expect(box.height).toBeLessThanOrEqual(300)
    // Full width: the frame spans the page's content, like the header.
    expect(box.width).toBeGreaterThan(1150)

    // Capped at 300px, the 4:1 image is narrower than the frame: centered, the dot screen on both sides.
    const shown = (await img.boundingBox())!
    expect(shown.width).toBeLessThan(box.width - 100)
    expect(shown.x + shown.width / 2).toBeCloseTo(box.x + box.width / 2, 0)
    const screen = await img.evaluate((el) => getComputedStyle(el.parentElement!))
    expect(screen.backgroundColor).toBe('rgb(13, 13, 13)')
    expect(screen.backgroundImage).toContain('radial-gradient')
  })

  test('on a phone the side column falls below the news', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const news = (await page.getByRole('article').last().boundingBox())!
    const side = (await sideColumn(page).boundingBox())!
    expect(side.y).toBeGreaterThanOrEqual(news.y + news.height)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })

  test('ads outside their run dates stay off the site, and the list says why', async ({ page }) => {
    await createAd('Mañana', { startDate: runDate(1), endDate: runDate(5) })
    await createAd('Ayer', { startDate: runDate(-5), endDate: runDate(-1) })
    await page.goto('/')
    const shown = await ourImages(sideColumn(page))
    expect(shown).not.toContain('Logo de Mañana')
    expect(shown).not.toContain('Logo de Ayer')

    await login({ page, user: testStaff })
    await page.goto('/admin/collections/blocks?limit=100')
    const row = (name: string) => page.getByRole('row').filter({ hasText: `${name} ${marker}` })
    await expect(row('Mañana')).toContainText(/Empieza el \d{1,2}\/\d{1,2}/)
    await expect(row('Ayer')).toContainText('Vencida')
    await expect(row('Farmacia Central')).toContainText('En el sitio')
  })

  test('switching a block off removes it from the site, and on brings it back', async ({
    page,
    browser,
  }) => {
    const ad = await createAd('Interruptor')
    const reader = await (await browser.newContext()).newPage()
    const shown = async () => {
      await reader.reload()
      return ourImages(sideColumn(reader))
    }
    await reader.goto('/')
    expect(await shown()).toContain('Logo de Interruptor')

    await login({ page, user: testStaff })
    const toggle = async () => {
      await page.goto(`/admin/collections/blocks/${ad.id}`)
      await page.getByText('Activa', { exact: true }).click()
      const saved = page.waitForResponse(
        (r) => r.url().includes('/api/blocks') && r.request().method() !== 'GET' && r.ok(),
      )
      await page.getByRole('button', { name: 'Guardar', exact: true }).click()
      await saved
    }

    await toggle()
    expect(await shown()).not.toContain('Logo de Interruptor')
    await toggle()
    expect(await shown()).toContain('Logo de Interruptor')
  })

  test('a banner promo shows under the menu on Home, category, post and not-found pages, with no label, and a phone gets its phone image', async ({
    page,
    baseURL,
  }) => {
    const payload = await getPayload({ config })
    const wide = await image('Seguinos en Instagram', { width: 1200, height: 200 })
    const phone = await image('Instagram en el celu', { width: 400, height: 200 })
    await payload.create({
      collection: 'blocks',
      data: {
        type: 'promo',
        name: `Instagram ${marker}`,
        image: wide.id,
        phoneImage: phone.id,
        link: `${baseURL}/`,
        location: 'banner',
      },
    })

    await page.setViewportSize({ width: 1280, height: 800 })
    const promo = page.getByRole('link', { name: /Seguinos en Instagram/ })
    for (const path of [...pages, '/nota/no-existe']) {
      await page.goto(path)
      await expect(promo).toBeVisible()
      await expect(promo).not.toHaveAttribute('target')
      await expect(card(page, /Seguinos en Instagram/)).not.toContainText('Publicidad')
      await expectRecorte(card(page, /Seguinos en Instagram/))
      const menu = (await page.getByRole('navigation', { name: 'Categorías' }).boundingBox())!
      expect((await promo.boundingBox())!.y).toBeGreaterThanOrEqual(menu.y + menu.height)
    }

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await expect
      .poll(() => promo.getByRole('img').evaluate((el: HTMLImageElement) => el.currentSrc))
      .toContain(phone.filename!)
  })
})
