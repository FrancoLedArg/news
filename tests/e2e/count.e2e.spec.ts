import { expect, type Page, test } from '@playwright/test'

import { argentinaDay } from '../../src/utils/blockStatus'
import { livePostsPage } from '../../src/utils/db/posts'
import { postCounts, siteCounts } from '../../src/utils/db/readerCounts'
import { seedSite } from '../helpers/seed'

const today = () => argentinaDay(new Date())
const siteVisits = async () =>
  (await siteCounts({ kind: 'source', from: today(), to: today() }, []))[0].count

// Matching the body skips a report from the page before, which React's development mode can send twice.
const report = (page: Page, body: object) =>
  page.waitForResponse(
    (r) => r.url().endsWith('/count') && r.request().postData() === JSON.stringify(body),
  )

test.describe('Reader counts (/count, ADR 0010)', () => {
  test.beforeEach(async () => {
    await seedSite()
  })

  test('a post page counts a visit to that post, with where the reader came from', async ({
    page,
  }) => {
    const [post] = (await livePostsPage({ page: 1, perPage: 1 })).posts
    const sent = report(page, { post: post.id, source: 'google' })
    await page.goto(`/nota/${post.slug}`, { referer: 'https://www.google.com/' })
    expect((await sent).status()).toBe(204)
    expect(
      await postCounts({ kind: 'source', from: today(), to: today(), post: post.id }, ['key']),
    ).toEqual([{ key: 'google', count: expect.any(Number) }])
  })

  test('Home counts a site visit, and the reader keeps their source on the next page', async ({
    page,
  }) => {
    const home = report(page, { source: 'whatsapp' })
    await page.goto('/?utm_source=whatsapp')
    await home
    // React's development mode may send it twice; the count's key is what matters here.
    expect(await siteCounts({ kind: 'source', from: today(), to: today() }, ['key'])).toEqual([
      { key: 'whatsapp', count: expect.any(Number) },
    ])

    const [post] = (await livePostsPage({ page: 1, perPage: 1 })).posts
    const next = report(page, { post: post.id, source: 'whatsapp' })
    await page.getByRole('link', { name: post.title! }).click()
    await next
  })

  test('refuses broken reports and counts nothing for bots', async ({ request }) => {
    const send = (data: string, userAgent = 'Mozilla/5.0 Chrome/131.0') =>
      request.post('/count', {
        data,
        headers: { 'content-type': 'text/plain', 'user-agent': userAgent },
      })
    expect((await send('{nope')).status()).toBe(400)
    expect((await send(JSON.stringify({ source: 'tiktok' }))).status()).toBe(400)
    expect((await send('x'.repeat(2000))).status()).toBe(413)

    const before = await siteVisits()
    expect((await send(JSON.stringify({ source: 'direct' }), 'Googlebot/2.1')).status()).toBe(204)
    expect(await siteVisits()).toBe(before)
    expect((await send(JSON.stringify({ source: 'direct' }))).status()).toBe(204)
    expect(await siteVisits()).toBe(before + 1)
  })
})
