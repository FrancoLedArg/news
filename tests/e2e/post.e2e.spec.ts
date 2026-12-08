import { expect, type Page, test } from '@playwright/test'

import { addCategory } from '../../src/utils/db/categories'
import { addPost, livePostsPage } from '../../src/utils/db/posts'
import { addStaff } from '../../src/utils/db/staff'
import { seedSite } from '../helpers/seed'

let titles: string[]

// Matching the body skips a report from the page before, which React's development mode can send twice.
const report = (page: Page, body: object) =>
  page.waitForResponse(
    (r) => r.url().endsWith('/count') && r.request().postData() === JSON.stringify(body),
  )

// The cards of "Seguí leyendo" (Más leídas in the side column has titles too).
const keepReading = (page: Page) =>
  page
    .locator('section', { has: page.getByRole('heading', { name: 'Seguí leyendo' }) })
    .locator('h3')

const paragraph = (text: string) => ({
  type: 'paragraph',
  version: 1,
  children: [{ type: 'text', text, format: 0, version: 1 }],
})

test.describe('Post page', () => {
  test.beforeEach(async () => {
    titles = (await seedSite()).postTitles
  })

  test('shows the top, the text and the end', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: titles[0] }).click()
    // The first article is the post; the cards of "Seguí leyendo" come after it.
    const article = page.getByRole('article').first()
    await expect(article.getByRole('heading', { level: 1 })).toHaveText(titles[0])
    await expect(article.getByText('Una bajada corta')).toBeVisible()
    await expect(article.locator('header').getByRole('img', { name: 'Foto 1' })).toBeVisible()
    await expect(article.getByText('Epígrafe de la foto.')).toBeVisible()
    await expect(article.getByText(/min de lectura/)).toBeVisible()
    // The text: paragraphs with bold and italic, a Subtítulo and a list.
    await expect(article.locator('strong')).toHaveText('Esta es una nota de prueba')
    await expect(article.locator('em')).toHaveText('opinar')
    await expect(article.getByRole('heading', { level: 2, name: 'Qué se sabe' })).toBeVisible()
    await expect(
      article.getByRole('listitem').filter({ hasText: 'fuentes oficiales' }),
    ).toBeVisible()
    // The end: credits, Temas, and the share strip a second time.
    await expect(article.getByText('Redacción BOTICA')).toBeVisible()
    await expect(article.getByText('Temas')).toBeVisible()
    await expect(article.getByText('Compartí esta nota')).toHaveCount(2)
  })

  test('a share click is counted with its network', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // WhatsApp opens in a new tab; the test never leaves for the real site.
    await context.route('https://wa.me/**', (route) => route.abort())
    const [post] = (await livePostsPage({ page: 1, perPage: 1 })).posts
    await page.goto(`/nota/${post.slug}`)
    const top = page.getByRole('article').first().locator('header')

    const copied = report(page, { post: post.id, network: 'copy' })
    await top.getByRole('button', { name: 'Copiar enlace' }).click()
    expect((await copied).status()).toBe(204)
    await expect(top.getByRole('button', { name: 'Enlace copiado' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
      new RegExp(`/nota/${post.slug}$`),
    )

    const shared = report(page, { post: post.id, network: 'whatsapp' })
    await top.getByRole('link', { name: 'WhatsApp' }).click()
    expect((await shared).status()).toBe(204)
  })

  test('shows the author in an ink box at the top and at the end', async ({ page }) => {
    const author = await addStaff({ name: 'Carla Juárez', email: 'carla@example.com' })
    await addPost({
      title: 'Con autora',
      summary: 'Bajada',
      authorId: Number(author.id),
      credits: 'Fotos: Diego Paz',
      categoryIds: [],
      publishedAt: new Date(),
    })
    await page.goto('/nota/con-autora')
    await expect(page.getByRole('article').first().getByText('Por Carla Juárez')).toHaveCount(2)
  })

  test('the cover shows its credit alone when there is no caption', async ({ page }) => {
    const [first] = (await livePostsPage({ page: 1, perPage: 1 })).posts
    await addPost({
      title: 'Solo el crédito',
      summary: 'Bajada',
      coverImageId: first.cover!.id,
      photoCredit: 'Foto: Diego Paz',
      categoryIds: [],
      publishedAt: new Date(),
    })
    await page.goto('/nota/solo-el-credito')
    await expect(page.locator('header figcaption')).toHaveText('Foto: Diego Paz')
  })

  test("a social post loads its network's script only when the reader gets near it, and keeps its link if the script fails", async ({
    page,
  }) => {
    const url = 'https://www.instagram.com/p/C1abc/'
    await addPost({
      title: 'Con un posteo',
      summary: 'Bajada',
      body: {
        root: {
          type: 'root',
          version: 1,
          children: [
            ...Array.from({ length: 40 }, (_, i) => paragraph(`Párrafo ${i + 1}, largo de leer.`)),
            { type: 'embed', version: 1, url },
          ],
        },
      },
      categoryIds: [],
      publishedAt: new Date(),
    })
    const asked: string[] = []
    await page.route('https://www.instagram.com/embed.js', (route) => {
      asked.push(route.request().url())
      return route.abort()
    })
    await page.goto('/nota/con-un-posteo')
    const link = page.getByRole('link', { name: 'Ver la publicación en Instagram' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(asked).toEqual([])

    await link.scrollIntoViewIfNeeded()
    await expect.poll(() => asked.length).toBe(1)
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', url)
  })

  test("on a post with both, Instagram's script loads before Facebook's (Facebook's first breaks it)", async ({
    page,
  }) => {
    await addPost({
      title: 'Con Facebook e Instagram',
      summary: 'Bajada',
      body: {
        root: {
          type: 'root',
          version: 1,
          children: [
            { type: 'embed', version: 1, url: 'https://www.facebook.com/botica/posts/456' },
            ...Array.from({ length: 40 }, (_, i) => paragraph(`Párrafo ${i + 1}, largo de leer.`)),
            { type: 'embed', version: 1, url: 'https://www.instagram.com/p/C1abc/' },
          ],
        },
      },
      categoryIds: [],
      publishedAt: new Date(),
    })
    const loaded: string[] = []
    for (const [src, name] of [
      ['https://www.instagram.com/embed.js', 'instagram'],
      ['https://connect.facebook.net/**', 'facebook'],
    ]) {
      await page.route(src, (route) => {
        loaded.push(name)
        return route.fulfill({ contentType: 'text/javascript', body: '' })
      })
    }
    await page.goto('/nota/con-facebook-e-instagram')
    await expect.poll(() => loaded).toEqual(['instagram', 'facebook'])
  })

  test('a post that was never published is not found', async ({ page }) => {
    await addPost({ title: 'Borrador secreto', summary: 'Bajada', categoryIds: [] })
    const response = await page.goto('/nota/borrador-secreto')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()
  })

  test('ends with "Seguí leyendo": the 3 newest other posts of its main category', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('link', { name: titles[0] }).click()
    await expect(page.getByRole('heading', { name: 'Seguí leyendo' })).toBeVisible()
    // Seed: post 1's main category is Política, like every sixth post.
    await expect(keepReading(page)).toHaveText([titles[6], titles[12], titles[18]])
  })

  test('fills "Seguí leyendo" with the newest posts of any category', async ({ page }) => {
    const lonely = await addCategory({ name: 'Turismo' })
    await addPost({
      title: 'Nota sola en su categoría',
      summary: 'Bajada',
      categoryIds: [lonely.id],
      publishedAt: new Date(),
    })
    await page.goto('/nota/nota-sola-en-su-categoria')
    await expect(page.getByRole('heading', { name: 'Seguí leyendo' })).toBeVisible()
    await expect(keepReading(page)).toHaveText(titles.slice(0, 3))
  })
})
