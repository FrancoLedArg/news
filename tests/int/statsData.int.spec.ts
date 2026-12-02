import { sql } from '@payloadcms/db-postgres'
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { readPostStats, readStats } from '@/lib/stats'

let payload: Payload
const marker = 'Nota estadísticas int'
const categoryName = 'Categoría estadísticas int'
// Days long before any real count, so these are the first counted days. Argentina is UTC−3.
const now = new Date('2000-03-20T12:00:00-03:00')
const ids: Record<string, number> = {}

const site = (day: string, key: string, count: number) =>
  payload.db.drizzle.execute(
    sql`insert into reader_site_counts (day, kind, key, count) values (${day}, 'source', ${key}, ${count})`,
  )
const post = (id: number, day: string, kind: string, key: string, count: number) =>
  payload.db.drizzle.execute(
    sql`insert into reader_post_counts (day, post_id, kind, key, count) values (${day}, ${id}, ${kind}, ${key}, ${count})`,
  )

async function cleanup() {
  await payload.db.drizzle.execute(sql`delete from reader_site_counts where day like '2000-%'`)
  await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
  await payload.delete({ collection: 'categories', where: { name: { equals: categoryName } } })
}

describe('Statistics page data', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await cleanup()
    const category = await payload.create({
      collection: 'categories',
      data: { name: categoryName },
    })
    // Draft posts given a publish moment directly: no cover image needed, no refresh.
    for (const [name, publishedAt] of [
      ['A', '2000-03-02T10:00:00-03:00'],
      ['B', '2000-03-18T09:00:00-03:00'],
      ['Old', '2000-01-10T09:00:00-03:00'],
    ]) {
      const { id } = await payload.create({
        collection: 'posts',
        data: { title: `${marker} ${name}`, categories: [category.id] },
        draft: true,
      })
      await payload.db.updateOne({
        collection: 'posts',
        id,
        data: { publishedAt: new Date(publishedAt).toISOString() },
      })
      ids[name] = id
    }
    await site('2000-02-01', 'google', 100) // the first counted day
    await site('2000-03-05', 'google', 150)
    await site('2000-03-05', 'whatsapp', 50)
    await post(ids.A, '2000-03-02', 'source', 'whatsapp', 10)
    await post(ids.A, '2000-03-08', 'source', 'google', 5) // its 7th day
    await post(ids.A, '2000-03-09', 'source', 'google', 1000) // day 8: not in its first 7 days
    await post(ids.A, '2000-03-03', 'share', 'whatsapp', 3)
    await post(ids.Old, '2000-03-05', 'source', 'google', 40)
    await post(ids.Old, '2000-03-05', 'source', 'direct', 10)
  })

  afterAll(cleanup)

  it('ranks posts by visits in their first 7 days and compares with the same days before', async () => {
    const s = await readStats(payload, 'mes', '2000-03-10', now)

    expect(s.period).toMatchObject({ from: '2000-03-01', to: '2000-03-20' })
    expect(s.visits).toBe(200)
    expect(s.prevVisits).toBe(100)
    expect(s.published).toBe(2)
    expect(s.best.map((x) => [x.title, x.firstWeekVisits, x.firstWeekShares])).toEqual([
      [`${marker} A`, 15, 3],
    ])
    expect(s.counting).toBe(1) // B went up 2 days ago
    expect(s.stillRead).toMatchObject([{ title: `${marker} Old`, visits: 50, google: 40 }])
    expect(s.byCategory).toMatchObject([{ name: categoryName, posts: 1, average: 15 }])
    expect(s.sources.find((x) => x.key === 'google')).toMatchObject({ percent: 75, change: -25 })
  })

  it("shows one post's numbers since it went up", async () => {
    const s = await readPostStats(payload, ids.A, now)

    expect(s).toMatchObject({ visits: 1015, firstWeekVisits: 15, shares: 3 })
    expect(s?.line[0]).toMatchObject({ day: '2000-03-02', count: 10 })
    expect(await readPostStats(payload, ids.B, now)).toMatchObject({ firstWeekVisits: null })
  })
})
