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

/** A side column ad running from today to next week. Its image is described as "Logo de <advertiser>". */
async function createAd(advertiser: string, extra: Partial<Block> = {}) {
  const payload = await getPayload({ config })
  return payload.create({
    collection: 'blocks',
    data: {
      type: 'ad',
      advertiser: `${advertiser} ${marker}`,
      image: (await image(`Logo de ${advertiser}`)).id,
      startDate: runDate(0),
      endDate: runDate(7),
      location: 'side',
      ...extra,
    },
  })
}

const sideColumn = (page: Page) => page.getByRole('complementary', { name: 'Columna lateral' })
// A block's card: the list item around its label and its image.
const card = (image: Locator) => image.locator('xpath=ancestor::li[1]')
// Our blocks' images in site order; the database is shared, so others may show too.
const ourImages = async (where: Locator) =>
  (await where.getByRole('img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('alt'))))
    .filter((alt) => alt?.endsWith(marker))
    .map((alt) => alt!.replace(` ${marker}`, ''))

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
    const post = await payload.create({
      collection: 'posts',
      data: {
        title: `Nota ${marker}`,
        summary: 'Bajada',
        coverImage: (await image('Portada')).id,
        categories: [category.id],
        _status: 'published',
      },
    })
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
    const news = (await page.getByRole('heading', { name: 'Últimas notas' }).boundingBox())!
    expect(news.width).toBeGreaterThan(1000)
  })

  test('staff are told an ad needs run dates', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/blocks/create')
    await page.getByLabel('Anunciante').fill(`Sin fechas ${marker}`)
    await page.getByRole('button', { name: 'Save' }).click()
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
      const label = card(logo(page)).getByText('Publicidad', { exact: true })
      await expect(label).toBeVisible()
      expect((await label.boundingBox())!.y).toBeLessThan((await logo(page).boundingBox())!.y)
    }

    const link = sideColumn(page).getByRole('link', { name: /Logo de Farmacia Central/ })
    await expect(link).toHaveAttribute('rel', 'sponsored noopener')
    const [tab] = await Promise.all([page.context().waitForEvent('page'), link.click()])
    await expect(tab).toHaveURL(/desde=farmacia/)
    await tab.close()
  })

  test('a 2-slot ad is twice as tall as a 1-slot one, and its image shows whole', async ({
    page,
  }) => {
    await createAd('Doble', { slots: 2 })
    await page.setViewportSize({ width: 1280, height: 1600 })
    await page.goto('/')
    const single = card(sideColumn(page).getByRole('img', { name: /Logo de Farmacia Central/ }))
    const img = sideColumn(page).getByRole('img', { name: /Logo de Doble/ })
    const one = (await single.boundingBox())!
    const two = (await card(img).boundingBox())!
    expect(two.height / one.height).toBeCloseTo(2, 1)

    await expect(img).toHaveCSS('object-fit', 'contain')
    const box = (await img.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(two.y)
    expect(box.y + box.height).toBeLessThanOrEqual(two.y + two.height)
  })

  test('on a phone the side column falls below the news', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const news = (await page
      .getByRole('heading', { name: 'Últimas notas' })
      .locator('..')
      .boundingBox())!
    const side = (await sideColumn(page).boundingBox())!
    expect(side.y).toBeGreaterThanOrEqual(news.y + news.height)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })

  test('changing the order in the list changes the order on the site', async ({
    page,
    browser,
  }) => {
    await createAd('Primera')
    await createAd('Segunda')
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/blocks?limit=100')
    const handle = (name: string) =>
      page.getByRole('row').filter({ hasText: name }).locator('.sort-row')

    const from = (await handle(`Segunda ${marker}`).boundingBox())!
    const to = (await handle(`Primera ${marker}`).boundingBox())!
    const saved = page.waitForResponse((r) => r.url().includes('/reorder') && r.ok())
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(to.x + to.width / 2, to.y + 2, { steps: 20 })
    await page.mouse.up()
    await saved

    const reader = await (await browser.newContext()).newPage()
    await reader.goto('/')
    const order = await ourImages(sideColumn(reader))
    expect(order.indexOf('Logo de Segunda')).toBe(order.indexOf('Logo de Primera') - 1)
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
      await page.getByRole('button', { name: 'Save' }).click()
      await saved
    }

    await toggle()
    expect(await shown()).not.toContain('Logo de Interruptor')
    await toggle()
    expect(await shown()).toContain('Logo de Interruptor')
  })

  test('a banner promo shows under the menu on every page, with no label, and a phone gets its phone image', async ({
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
      await expect(card(promo.getByRole('img'))).not.toContainText('Publicidad')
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
