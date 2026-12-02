import { test, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const marker = `e2e conteo ${stamp}`

let post: { id: number; slug: string; title: string }
let categorySlug: string

// Waits for the report a page sends to the reader statistics (ADR 0010). Matching the body skips a report from the
// page before, which React's development mode can send twice.
const report = (page: Page, body: object) =>
  page.waitForRequest((r) => r.url().endsWith('/count') && r.postData() === JSON.stringify(body), {
    timeout: 15_000,
  })

test.describe('Reader statistics', () => {
  test.beforeAll(async () => {
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt: `Portada ${marker}` },
      file: await testImageFile({ width: 1600, height: 900 }),
    })
    const category = await payload.create({ collection: 'categories', data: { name: marker } })
    categorySlug = category.slug!
    const doc = await payload.create({
      collection: 'posts',
      data: {
        title: `Nota ${marker}`,
        summary: `Bajada ${marker}`,
        coverImage: image.id,
        categories: [category.id],
        _status: 'published',
      },
    })
    post = { id: doc.id, slug: doc.slug!, title: doc.title }
  })

  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
    await payload.delete({ collection: 'categories', where: { name: { equals: marker } } })
    await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
  })

  test('a post page reports a visit to that post, with where the reader came from', async ({
    page,
  }) => {
    const sent = report(page, { post: post.id, source: 'google' })
    await page.goto(`/nota/${post.slug}`, { referer: 'https://www.google.com/' })
    await sent
  })

  test('Home reports a site visit, and the reader keeps their source on the next page', async ({
    page,
  }) => {
    const home = report(page, { source: 'whatsapp' })
    await page.goto('/?utm_source=whatsapp')
    await home

    const next = report(page, { post: post.id, source: 'whatsapp' })
    await page.getByRole('link', { name: post.title }).first().click()
    await next
  })

  test('a category page reports a site visit', async ({ page }) => {
    const sent = report(page, { source: 'direct' })
    await page.goto(`/categoria/${categorySlug}`)
    await sent
  })
})
