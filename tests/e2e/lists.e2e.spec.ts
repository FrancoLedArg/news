import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { testImageFile } from '../helpers/testImage'

// The database is shared with other tests, so lists are checked through posts made here, published last.
const stamp = Date.now()
const marker = `e2e lista ${stamp}`
const deportes = `Deportes ${marker}`
const politica = `Política ${marker}`
const alt = `Portada ${marker}`
const title = (n: number) => `Nota ${n} ${marker}`

let deportesSlug: string
let politicaSlug: string
let imageId: number

async function publishPost(n: number, categories: number[]) {
  const payload = await getPayload({ config })
  return payload.create({
    collection: 'posts',
    data: {
      title: title(n),
      highlight: 'Nota',
      summary: `Bajada ${n} ${marker}`,
      coverImage: imageId,
      categories,
      _status: 'published',
    },
  })
}

const cards = (page: Page) => page.getByRole('article')
const titles = (page: Page) => cards(page).getByRole('heading').allTextContents()
const moreLink = (page: Page) => page.getByRole('link', { name: 'Más notas' })

test.describe('Lists of posts', () => {
  test.beforeAll(async () => {
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt },
      file: await testImageFile({ width: 2000, height: 1125 }),
    })
    imageId = image.id
    const d = await payload.create({ collection: 'categories', data: { name: deportes } })
    const p = await payload.create({ collection: 'categories', data: { name: politica } })
    deportesSlug = d.slug!
    politicaSlug = p.slug!

    await publishPost(0, [p.id])
    for (let n = 1; n <= 19; n++) await publishPost(n, [d.id])
    await publishPost(20, [d.id, p.id])
    await publishPost(21, [d.id])
    await payload.create({
      collection: 'posts',
      data: { title: `Borrador ${marker}`, categories: [d.id], _status: 'draft' },
      draft: true,
    })
  })

  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
    await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: alt } } })
  })

  test('a category page lists its published posts, newest first, 20 at a time', async ({
    page,
  }) => {
    await test.step('21 posts: the newest 20, no drafts, then "Más notas" to the oldest', async () => {
      await page.goto(`/categoria/${deportesSlug}`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(deportes)
      expect(await titles(page)).toEqual(Array.from({ length: 20 }, (_, i) => title(21 - i)))
      await expect(page.getByText(`Borrador ${marker}`)).toHaveCount(0)
      await moreLink(page).click()
      await expect(page).toHaveURL(`/categoria/${deportesSlug}/pagina/2`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(deportes)
      expect(await titles(page)).toEqual([title(1)])
      await expect(moreLink(page)).toHaveCount(0)
    })

    await test.step('each post shows its cover image, title and summary', async () => {
      const first = cards(page).first()
      await expect(first.getByRole('img', { name: alt })).toBeVisible()
      await expect(first.getByRole('heading')).toHaveText(title(1))
      await expect(first.getByText(`Bajada 1 ${marker}`)).toBeVisible()
    })

    await test.step('a post in two categories shows on both; 20 or fewer, no "Más notas"', async () => {
      await page.goto(`/categoria/${politicaSlug}`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(politica)
      expect(await titles(page)).toEqual([title(20), title(0)])
      await expect(moreLink(page)).toHaveCount(0)
    })
  })

  test('the Home page lists the newest published posts, 20 at a time', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('Próximamente')).toHaveCount(0)
    const shown = await titles(page)
    expect(shown).toHaveLength(20)
    expect(shown.slice(0, 3)).toEqual([title(21), title(20), title(19)])
    await expect(page.getByText(`Borrador ${marker}`)).toHaveCount(0)

    await moreLink(page).click()
    await expect(page).toHaveURL('/pagina/2')
    expect((await titles(page)).slice(0, 2)).toEqual([title(1), title(0)])
  })

  test('clicking a post in a list opens it', async ({ page }) => {
    await page.goto(`/categoria/${politicaSlug}`)
    await cards(page)
      .getByRole('link', { name: title(0) })
      .click()
    await expect(page).toHaveURL(/\/nota\//)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title(0))
  })

  test('a page past the last one says so in Spanish and keeps the menu', async ({ page }) => {
    const response = await page.goto('/pagina/999')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible()
    await expect(
      page.getByRole('navigation', { name: 'Categorías' }).getByRole('link', { name: deportes }),
    ).toBeVisible()
  })

  test("a renamed category's old address redirects to the new one, page number included", async ({
    page,
  }) => {
    const payload = await getPayload({ config })
    const category = await payload.create({
      collection: 'categories',
      data: { name: `Viejo ${marker}` },
    })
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
