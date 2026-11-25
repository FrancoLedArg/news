import { test, expect, type Locator, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { testImageFile } from '../helpers/testImage'

// The database is shared with other tests, so shapes are checked on category pages made here; Home is checked
// through posts made here, published last.
const stamp = Date.now()
const marker = `e2e lista ${stamp}`
const alt = `Portada ${marker}`

let imageId: number

async function newCategory(name: string) {
  const payload = await getPayload({ config })
  return payload.create({ collection: 'categories', data: { name: `${name} ${marker}` } })
}

async function publish(title: string, categories: number[]) {
  const payload = await getPayload({ config })
  return payload.create({
    collection: 'posts',
    data: {
      title,
      highlight: title.split(' ')[0],
      summary: `Bajada de ${title}`,
      coverImage: imageId,
      categories,
      _status: 'published',
    },
  })
}

const main = (page: Page) => page.getByRole('main')
const region = (page: Page, name: string) => main(page).getByRole('region', { name, exact: true })
const wall = (page: Page) => region(page, 'Lo último')
const archive = (page: Page) => region(page, 'Del archivo')
const article = (where: Locator, title: string) =>
  where.getByRole('article').filter({ has: where.page().getByRole('heading', { name: title }) })
/** Every post title on the page, in page order. */
const titles = (page: Page) =>
  main(page)
    .getByRole('heading')
    .filter({ has: page.getByRole('link') })
    .allTextContents()
const moreLink = (page: Page) => page.getByRole('link', { name: 'Más notas' })
const img = (where: Locator) => where.getByRole('img').first()
// The file the page asks for; lazy photos below the fold have not loaded it yet.
const src = async (image: Locator) => (await image.getAttribute('src')) ?? ''

/** Each row of the wall's grid starts at its left edge and ends at its right edge. */
async function expectFullRows(page: Page) {
  const boxes = await wall(page)
    .getByRole('article')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))
  const left = Math.min(...boxes.map((b) => b.left))
  const right = Math.max(...boxes.map((b) => b.right))
  for (const top of new Set(boxes.map((b) => Math.round(b.top)))) {
    const row = boxes.filter((b) => Math.round(b.top) === top)
    expect(Math.min(...row.map((b) => b.left))).toBeCloseTo(left, 0)
    expect(Math.max(...row.map((b) => b.right))).toBeCloseTo(right, 0)
  }
}

test.describe('Home, category pages and older posts', () => {
  test.beforeAll(async () => {
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt, focalX: 20, focalY: 70 },
      file: await testImageFile({ width: 2400, height: 1500 }),
    })
    imageId = image.id
  })

  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
    await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: alt } } })
  })

  test('with 1, 4, 8, 12 and 30 posts, a category page shows the newest on the cover and fills every row', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1280, height: 900 })
    const other = await newCategory('Otra')
    let twelve = ''
    for (const [count, onWall, inArchive] of [
      [1, 0, 0],
      [4, 3, 0],
      [8, 7, 0],
      [12, 11, 0],
      [30, 11, 10],
    ]) {
      await test.step(`${count} posts`, async () => {
        const category = await newCategory(`Forma ${count}`)
        const title = (n: number) => `F${count}n${n} ${marker}`
        for (let n = 1; n <= count; n++) await publish(title(n), [category.id])
        await publish(`Ajena ${count} ${marker}`, [other.id])
        await (
          await getPayload({ config })
        ).create({
          collection: 'posts',
          data: { title: `Borrador ${count} ${marker}`, categories: [category.id] },
          draft: true,
        })

        if (count === 12) twelve = category.slug!
        await page.goto(`/categoria/${category.slug}`)
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(category.name)
        await expect(
          main(page).getByRole('heading', { level: 2, name: title(count) }),
        ).toBeVisible()
        await expect(wall(page).getByRole('article')).toHaveCount(onWall)
        await expect(archive(page).getByRole('article')).toHaveCount(inArchive)
        if (onWall) await expectFullRows(page)

        // Only this category's published posts, newest first on the cover and in the archive.
        const shown = await titles(page)
        const newest = Array.from({ length: Math.min(count, 22) }, (_, i) => title(count - i))
        expect([...shown].sort()).toEqual([...newest].sort())
        expect(shown[0]).toBe(title(count))
        if (inArchive) expect(shown.slice(-inArchive)).toEqual(newest.slice(-inArchive))
        await expect(moreLink(page)).toHaveCount(count > 22 ? 1 : 0)
      })
    }

    await test.step('the shapes: lead, portrait, pasted photo, red poster, small card, black poster, small card, short lines', async () => {
      await page.goto(`/categoria/${twelve}`)
      const at = (n: number) => article(wall(page), `F12n${n} ${marker}`)
      expect(await src(img(at(11)))).toContain('-1600x1000.')
      expect(await src(img(at(10)))).toContain('-960x1200.')
      await expect(at(9).getByRole('img')).toHaveCount(1)
      for (const poster of [8, 6]) await expect(at(poster).getByRole('img')).toHaveCount(0)
      for (const small of [7, 5]) expect(await src(img(at(small)))).toContain('-1200x800.')
      for (const short of [4, 3, 2, 1]) await expect(at(short).getByRole('img')).toHaveCount(0)
    })
  })

  test('each photo crop keeps the focus point in view', async ({ page }) => {
    const category = await newCategory('Foco')
    for (let n = 1; n <= 30; n++) await publish(`Foco${n} ${marker}`, [category.id])
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(`/categoria/${category.slug}`)

    // Shapes that change with the screen show the whole photo, placed on its focus point.
    const cover = main(page).getByRole('region', { name: `Foco30 ${marker}` })
    const pasted = article(wall(page), `Foco27 ${marker}`)
    for (const where of [cover, pasted]) {
      await expect(img(where)).toHaveCSS('object-position', '20% 70%')
      expect(await src(img(where))).toContain('-2000x1250.')
    }
    // Fixed shapes use the crops cut around the focus point at upload.
    expect(await src(img(article(wall(page), `Foco29 ${marker}`)))).toContain('-1600x1000.')
    // The archive photo is decorative (alt=""), so it has no img role to find it by.
    const archivePhoto = article(archive(page), `Foco9 ${marker}`).locator('img')
    expect(await src(archivePhoto)).toContain('-400x400.')
  })

  test('publishing a new post makes it the cover of Home and moves the others down one place', async ({
    page,
  }) => {
    const category = await newCategory('Inicio')
    const title = (n: number) => `Inicio${n} ${marker}`
    for (let n = 1; n <= 3; n++) await publish(title(n), [category.id])
    const lead = () => wall(page).getByRole('article').nth(0).getByRole('heading')
    const second = () => wall(page).getByRole('article').nth(1).getByRole('heading')

    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title(3))
    await expect(lead()).toHaveText(title(2))
    await expect(second()).toHaveText(title(1))

    await publish(title(4), [category.id])
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title(4))
    await expect(lead()).toHaveText(title(3))
    await expect(second()).toHaveText(title(2))
  })

  test('"Más notas" lists older posts, newest first', async ({ page }) => {
    const category = await newCategory('Viejas')
    const title = (n: number) => `Vieja${n} ${marker}`
    for (let n = 1; n <= 47; n++) await publish(title(n), [category.id])

    await page.goto(`/categoria/${category.slug}`)
    await moreLink(page).click()
    await expect(page).toHaveURL(`/categoria/${category.slug}/pagina/2`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(category.name)
    expect(await titles(page)).toEqual(Array.from({ length: 22 }, (_, i) => title(25 - i)))
    await moreLink(page).click()
    await expect(page).toHaveURL(`/categoria/${category.slug}/pagina/3`)
    expect(await titles(page)).toEqual([title(3), title(2), title(1)])
    await expect(moreLink(page)).toHaveCount(0)

    // Home too: its older posts include these, still newest first.
    await page.goto('/')
    await moreLink(page).click()
    await expect(page).toHaveURL('/pagina/2')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Más notas')
    expect((await titles(page)).filter((t) => t.startsWith('Vieja'))).toEqual(
      Array.from({ length: 22 }, (_, i) => title(25 - i)),
    )
  })

  test('clicking a post in a list opens it', async ({ page }) => {
    const category = await newCategory('Clic')
    await publish(`Clic1 ${marker}`, [category.id])
    await page.goto(`/categoria/${category.slug}`)
    await main(page)
      .getByRole('link', { name: `Clic1 ${marker}` })
      .click()
    await expect(page).toHaveURL(/\/nota\//)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Clic1 ${marker}`)
  })

  test('a page past the last one says so in Spanish and keeps the menu', async ({ page }) => {
    const category = await newCategory('Menú')
    await publish(`Menu1 ${marker}`, [category.id])
    const response = await page.goto('/pagina/999')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible()
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: category.name }),
    ).toBeVisible()
  })

  test("a renamed category's old address redirects to the new one, page number included", async ({
    page,
  }) => {
    const payload = await getPayload({ config })
    const category = await newCategory('Viejo')
    const renamed = await payload.update({
      collection: 'categories',
      id: category.id,
      data: { name: `Nuevo ${marker}` },
    })
    for (const [from, to] of [
      [`/categoria/${category.slug}`, `/categoria/${renamed.slug}`],
      [`/categoria/${category.slug}/pagina/2`, `/categoria/${renamed.slug}/pagina/2`],
    ]) {
      const response = await page.request.get(from, { maxRedirects: 0 })
      expect(response.status()).toBe(308)
      expect(response.headers().location).toBe(to)
    }
  })

  test('an unknown category says so', async ({ page }) => {
    const response = await page.goto(`/categoria/no-existe-${stamp}`)
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Categoría no encontrada' })).toBeVisible()
  })
})
