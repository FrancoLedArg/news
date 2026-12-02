import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/(frontend)/count/route'
import { mostRead, postCounts, siteCounts } from '@/lib/readerCounts'

let payload: Payload
let staffId: number
let postId: number

const staff = { name: 'Autora conteo', email: 'int-counts-staff@example.com' }
const marker = 'Nota conteo int'
// A day far from real data, so the tests read only their own counts. 02:30 UTC is still the day before in Argentina.
const day = '2001-03-04'
const now = new Date('2001-03-05T02:30:00Z')

const phone =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
const computer =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

const count = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request('http://localhost:3000/count', {
      method: 'POST',
      // sendBeacon sends a string as text/plain.
      headers: { 'content-type': 'text/plain', 'user-agent': computer, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )

const site = (kind: 'source' | 'device' | 'place') =>
  siteCounts(payload, { kind, from: day, to: day }, ['key'])

describe('Reader counts', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
    await payload.delete({ collection: 'staff', where: { email: { equals: staff.email } } })
    staffId = (await payload.create({ collection: 'staff', data: staff })).id
    postId = (
      await payload.create({
        collection: 'posts',
        data: { title: marker },
        draft: true,
        user: { collection: 'staff', id: staffId } as never,
      })
    ).id
    vi.useFakeTimers({ toFake: ['Date'], now })
  })

  afterEach(async () => {
    await payload.db.drizzle.execute(`delete from reader_site_counts where day like '2001-%'`)
    await payload.db.drizzle.execute(`delete from reader_post_counts where day like '2001-%'`)
  })

  afterAll(async () => {
    vi.useRealTimers()
    await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
    await payload.delete({ collection: 'staff', where: { email: { equals: staff.email } } })
  })

  it("adds a post visit to that Argentina day's totals: the post's source and the site's source, device and province", async () => {
    const response = await count(
      { post: postId, source: 'google' },
      { 'user-agent': phone, 'cf-ipcountry': 'AR', 'cf-region-code': 'G' },
    )
    await count({ post: postId, source: 'google' }, { 'cf-ipcountry': 'AR', 'cf-region-code': 'G' })

    expect(response.status).toBe(204)
    expect(
      await postCounts(payload, { kind: 'source', from: day, to: day }, ['day', 'post', 'key']),
    ).toEqual([{ day, post: postId, key: 'google', count: 2 }])
    expect(await site('source')).toEqual([{ key: 'google', count: 2 }])
    expect(await site('device')).toEqual([
      { key: 'computer', count: 1 },
      { key: 'phone', count: 1 },
    ])
    expect(await site('place')).toEqual([{ key: 'Santiago del Estero', count: 2 }])
  })

  it('adds a visit to Home or a category to the site only', async () => {
    await count({ source: 'direct' })

    expect(await site('source')).toEqual([{ key: 'direct', count: 1 }])
    expect(await postCounts(payload, { kind: 'source', from: day, to: day }, [])).toEqual([
      { count: 0 },
    ])
  })

  it('counts share clicks per post and network; with no grouping it gives the total', async () => {
    await count({ post: postId, network: 'whatsapp' })
    await count({ post: postId, network: 'whatsapp' })
    await count({ post: postId, network: 'copy' })

    const shares = { kind: 'share', from: day, to: day, post: postId } as const
    expect(await postCounts(payload, shares, ['key'])).toEqual([
      { key: 'copy', count: 1 },
      { key: 'whatsapp', count: 2 },
    ])
    expect(await postCounts(payload, shares, [])).toEqual([{ count: 3 }])
    expect(await site('source')).toEqual([])
  })

  it('names the country outside Argentina, and says when the place is unknown', async () => {
    await count({ source: 'other' }, { 'cf-ipcountry': 'BR', 'cf-region-code': 'SP' })
    await count({ source: 'other' }, { 'cf-ipcountry': 'AR' })
    await count({ source: 'other' })

    expect(await site('place')).toEqual([
      { key: 'AR', count: 1 },
      { key: 'BR', count: 1 },
      { key: 'XX', count: 1 },
    ])
  })

  it('ignores bots and requests with no browser name', async () => {
    const googlebot =
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0 Safari/537.36'
    expect((await count({ source: 'google' }, { 'user-agent': googlebot })).status).toBe(204)
    expect((await count({ source: 'google' }, { 'user-agent': '' })).status).toBe(204)

    expect(await site('source')).toEqual([])
  })

  it('refuses anything but a visit or a share click', async () => {
    for (const body of [
      'no es json',
      null,
      {},
      { source: 'twitter' },
      { post: 'abc', source: 'google' },
      { post: -1, source: 'google' },
      { network: 'whatsapp' },
      { post: postId, network: 'telegram' },
    ]) {
      expect((await count(body)).status, JSON.stringify(body)).toBe(400)
    }
    expect(await site('source')).toEqual([])
  })

  it('refuses a body over 1 KB, by its stated or its real length', async () => {
    const big = { source: 'google', pad: 'x'.repeat(1100) }
    expect((await count(big)).status).toBe(413)
    expect((await count({ source: 'google' }, { 'content-length': '5000' })).status).toBe(413)

    expect(await site('source')).toEqual([])
  })

  it('answers 429 after 60 reports in a minute from one reader, by CF-Connecting-IP or else X-Forwarded-For', async () => {
    const statuses = []
    for (let i = 0; i < 60; i++)
      statuses.push((await count({}, { 'cf-connecting-ip': '203.0.113.9' })).status)
    expect(new Set(statuses)).toEqual(new Set([400]))

    expect((await count({}, { 'cf-connecting-ip': '203.0.113.9' })).status).toBe(429)
    expect((await count({}, { 'x-forwarded-for': '203.0.113.9, 172.18.0.5' })).status).toBe(429)
    expect((await count({}, { 'cf-connecting-ip': '203.0.113.10' })).status).toBe(400)
  })

  it("counts a visit to a post that doesn't exist for the site only", async () => {
    await count({ post: 999999999, source: 'facebook' })

    expect(await site('source')).toEqual([{ key: 'facebook', count: 1 }])
    expect(await postCounts(payload, { kind: 'source', from: day, to: day }, ['key'])).toEqual([])
  })

  it("drops a post's counts when the post is deleted for good", async () => {
    const gone = await payload.create({
      collection: 'posts',
      data: { title: `${marker} borrada` },
      draft: true,
      user: { collection: 'staff', id: staffId } as never,
    })
    await count({ post: gone.id, source: 'google' })
    await count({ post: gone.id, network: 'facebook' })
    const all = { from: day, to: day, post: gone.id }
    expect(await postCounts(payload, { kind: 'source', ...all }, [])).toEqual([{ count: 1 }])

    await payload.delete({ collection: 'posts', id: gone.id })

    expect(await postCounts(payload, { kind: 'source', ...all }, [])).toEqual([{ count: 0 }])
    expect(await postCounts(payload, { kind: 'share', ...all }, [])).toEqual([{ count: 0 }])
  })

  it('ranks posts by visits in the last 7 days, today and the 6 days before, in Argentina time, skipping the Papelera (Más leídas)', async () => {
    const other = await payload.create({
      collection: 'posts',
      data: { title: `${marker} otra` },
      draft: true,
      user: { collection: 'staff', id: staffId } as never,
    })
    const visitOn = async (time: string, post: number, times: number) => {
      vi.setSystemTime(new Date(time))
      for (let i = 0; i < times; i++) await count({ post, source: 'google' })
    }
    await visitOn('2001-03-04T23:59:00-03:00', postId, 2) // today
    await visitOn('2001-02-26T00:00:00-03:00', other.id, 3) // 6 days before
    await visitOn('2001-02-25T23:59:00-03:00', postId, 5) // 7 days before: too old
    const trashed = await payload.create({
      collection: 'posts',
      data: { title: `${marker} papelera` },
      draft: true,
      user: { collection: 'staff', id: staffId } as never,
    })
    await visitOn('2001-03-04T12:00:00-03:00', trashed.id, 9)
    await payload.update({
      collection: 'posts',
      id: trashed.id,
      data: { deletedAt: new Date().toISOString() }, // as the admin's Eliminar sends it: no draft flag
    })
    vi.setSystemTime(now)

    expect(await mostRead(payload, now)).toEqual([
      { post: other.id, count: 3 },
      { post: postId, count: 2 },
    ])
  })
})
