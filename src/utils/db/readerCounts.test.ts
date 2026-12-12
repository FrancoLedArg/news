import { beforeEach, describe, expect, it } from 'vitest'

import { addCategory } from '@/utils/db/categories'
import { addPost } from '@/utils/db/posts'
import {
  addShare,
  addVisit,
  mostRead,
  postCounts,
  readersToday,
  readPostStats,
  readStats,
  siteCounts,
} from '@/utils/db/readerCounts'
import type { Source } from '@/utils/readerCounts'

import { emptyDatabase } from '../../../tests/helpers/db'

// 02:30 UTC on the 5th is still the 4th in Argentina.
const day = '2026-03-04'
const now = new Date('2026-03-05T02:30:00Z')

let post: number
const newPost = async (title: string) =>
  (await addPost({ title, summary: 'Bajada', categoryIds: [], publishedAt: now })).id

describe('Reader counts (ADR 0010)', () => {
  beforeEach(async () => {
    await emptyDatabase()
    await addCategory({ name: 'Deportes' })
    post = await newPost('Una nota')
  })

  it('adds a visit to that Argentina day’s totals: the post’s source and the site’s source, device and place', async () => {
    await addVisit({ post, source: 'google', device: 'phone', place: 'Santiago del Estero' }, now)
    await addVisit(
      { post, source: 'google', device: 'computer', place: 'Santiago del Estero' },
      now,
    )
    await addVisit({ source: 'direct', device: 'computer', place: 'XX' }, now)

    expect(
      await postCounts({ kind: 'source', from: day, to: day }, ['day', 'post', 'key']),
    ).toEqual([{ day, post, key: 'google', count: 2 }])
    const site = (kind: 'source' | 'device' | 'place') =>
      siteCounts({ kind, from: day, to: day }, ['key'])
    expect(await site('source')).toEqual([
      { key: 'direct', count: 1 },
      { key: 'google', count: 2 },
    ])
    expect(await site('device')).toEqual([
      { key: 'computer', count: 2 },
      { key: 'phone', count: 1 },
    ])
    expect(await site('place')).toEqual([
      { key: 'Santiago del Estero', count: 2 },
      { key: 'XX', count: 1 },
    ])
  })

  it('gives one total row when not grouped, 0 with no visits', async () => {
    expect(await siteCounts({ kind: 'source', from: day, to: day }, [])).toEqual([{ count: 0 }])
    await addVisit({ source: 'direct', device: 'computer', place: 'XX' }, now)
    expect(await siteCounts({ kind: 'source', from: day, to: day }, [])).toEqual([{ count: 1 }])
  })

  it('counts share clicks per post and network', async () => {
    await addShare(post, 'whatsapp', now)
    await addShare(post, 'whatsapp', now)
    expect(await postCounts({ kind: 'share', from: day, to: day, post }, ['key'])).toEqual([
      { key: 'whatsapp', count: 2 },
    ])
  })

  it('adds nothing for a post that does not exist', async () => {
    await addVisit(
      { post: post + 100, source: 'google', device: 'phone', place: 'Santiago del Estero' },
      now,
    )
    expect(await postCounts({ kind: 'source', from: day, to: day }, ['post'])).toEqual([])
  })

  it('ranks posts by visits in the last 7 days, most read first', async () => {
    const other = await newPost('Otra nota')
    const visit = (p: number, at: Date) =>
      addVisit({ post: p, source: 'direct', device: 'computer', place: 'XX' }, at)
    await visit(post, now)
    await visit(other, now)
    await visit(other, new Date(now.getTime() - 6 * 86_400_000))
    // 7 days back is outside the week.
    await visit(post, new Date(now.getTime() - 7 * 86_400_000))
    await visit(post, new Date(now.getTime() - 7 * 86_400_000))
    expect(await mostRead(now)).toEqual([
      { post: other, count: 2 },
      { post, count: 1 },
    ])
  })
})

// Argentina is UTC−3 all year.
const at = (time: string) => new Date(`${time}-03:00`)
const visits = async (
  n: number,
  time: string,
  source: Source,
  more: { post?: number; place?: string } = {},
) => {
  for (let i = 0; i < n; i++)
    await addVisit({ source, device: 'phone', place: 'XX', ...more }, at(time))
}

describe("Start screen readers (today's numbers, Argentina time)", () => {
  // 02:30 UTC on the 26th is still the 25th in Argentina: "today" is Wed 25/11/2026.
  const today = new Date('2026-11-26T02:30:00Z')
  let post: number

  beforeEach(async () => {
    await emptyDatabase()
    post = (await addPost({ title: 'Nota', summary: 'B', categoryIds: [], publishedAt: today })).id
    // Today: 4 visits, 3 shares.
    await visits(1, '2026-11-25T00:00:00', 'whatsapp', { post, place: 'Santiago del Estero' })
    await visits(1, '2026-11-25T12:00:00', 'whatsapp', { post, place: 'Santiago del Estero' })
    await visits(1, '2026-11-25T20:00:00', 'google', { post, place: 'BR' })
    await visits(1, '2026-11-25T23:30:00', 'direct', { post, place: 'XX' })
    await addShare(post, 'whatsapp', at('2026-11-25T09:00:00'))
    await addShare(post, 'copy', at('2026-11-25T23:30:00'))
    await addShare(post, 'facebook', at('2026-11-25T23:30:00'))
    // Yesterday late at night in Argentina, already the 25th in UTC: not today.
    await visits(1, '2026-11-24T23:59:00', 'google', { place: 'Tucumán' })
    await addShare(post, 'whatsapp', at('2026-11-24T23:59:00'))
    // 13 days ago is the first day of the line; 14 days ago is not on it.
    await visits(1, '2026-11-12T10:00:00', 'google')
    await visits(1, '2026-11-11T10:00:00', 'google')
  })

  it("counts today's visits and shares, and the last 14 days with today last", async () => {
    const readers = await readersToday(today)

    expect(readers).toMatchObject({ visits: 4, shares: 3 })
    expect(readers.days).toHaveLength(14)
    expect(readers.days[0]).toEqual({ day: '2026-11-12', count: 1 })
    expect(readers.days[1]).toEqual({ day: '2026-11-13', count: 0 })
    expect(readers.days[12]).toEqual({ day: '2026-11-24', count: 1 })
    expect(readers.days[13]).toEqual({ day: '2026-11-25', count: 4 })
  })

  it("splits today's visits by source and by place, unknown places in their own row", async () => {
    const { sources, places } = await readersToday(today)

    expect(sources).toEqual([
      { label: 'WhatsApp', percent: 50, other: false },
      { label: 'Facebook', percent: 0, other: false },
      { label: 'Google', percent: 25, other: false },
      { label: 'Directo', percent: 25, other: false },
      { label: 'Otros', percent: 0, other: true },
    ])
    expect(places.map((p) => [p.label, p.percent])).toEqual([
      ['Santiago del Estero', 50],
      ['Otras provincias', 0],
      ['Fuera de Argentina', 25],
      ['Ubicación desconocida', 25],
    ])
  })
})

describe('Estadísticas (#112)', () => {
  const now = at('2026-03-20T12:00:00')
  const ids: Record<string, number> = {}

  beforeEach(async () => {
    await emptyDatabase()
    const sports = (await addCategory({ name: 'Deportes' })).id
    for (const [name, time] of [
      ['A', '2026-03-02T10:00:00'],
      ['B', '2026-03-18T09:00:00'],
      ['Old', '2026-01-10T09:00:00'],
    ])
      ids[name] = (
        await addPost({ title: name, summary: 'B', categoryIds: [sports], publishedAt: at(time) })
      ).id
    await visits(2, '2026-02-01T10:00:00', 'google') // the first counted day
    await visits(3, '2026-03-02T11:00:00', 'whatsapp', { post: ids.A })
    await visits(2, '2026-03-08T11:00:00', 'google', { post: ids.A }) // its 7th day
    await visits(4, '2026-03-09T11:00:00', 'google', { post: ids.A }) // day 8: not in its first 7 days
    await addShare(ids.A, 'whatsapp', at('2026-03-03T11:00:00'))
    await visits(3, '2026-03-05T11:00:00', 'google', { post: ids.Old })
    await visits(1, '2026-03-05T11:00:00', 'direct', { post: ids.Old })
  })

  it('ranks posts by visits in their first 7 days and compares with the same days before', async () => {
    const s = await readStats('month', '2026-03-10', now)

    expect(s.period).toMatchObject({ from: '2026-03-01', to: '2026-03-20' })
    expect(s).toMatchObject({
      visits: 13,
      prevVisits: 2,
      shares: 1,
      published: 2,
      prevPublished: 0,
    })
    expect(s.best.map((x) => [x.title, x.firstWeekVisits, x.firstWeekShares])).toEqual([
      ['A', 5, 1],
    ])
    expect(s.counting).toBe(1) // B went up 2 days ago
    expect(s.stillRead).toMatchObject([{ title: 'Old', visits: 4, google: 3 }])
    expect(s.byCategory).toMatchObject([{ name: 'Deportes', posts: 1, average: 5 }])
    expect(s.sources.find((x) => x.key === 'google')).toMatchObject({ percent: 69, change: -31 })
  })

  it("shows one post's numbers, against the posts of the 30 days before it", async () => {
    const a = await readPostStats(ids.A, now)
    expect(a).toMatchObject({ visits: 9, firstWeekVisits: 5, shares: 1, averageFirstWeek: null })
    expect(a?.line[0]).toEqual({ day: '2026-03-02', count: 3, partial: false })

    // B still counts; A went up in the 30 days before it.
    expect(await readPostStats(ids.B, now)).toMatchObject({
      firstWeekVisits: null,
      averageFirstWeek: 5,
    })
  })

  it('gives no first-week number to a post whose first week began before counting did', async () => {
    expect(await readPostStats(ids.Old, now)).toMatchObject({ old: true, firstWeekVisits: null })
    expect((await readPostStats(ids.A, now))?.old).toBe(false)
    // Old went up in January, before the first counted day (1 February): it never ranks.
    const january = await readStats('month', '2026-01-15', now)
    expect(january.best).toEqual([])
    expect(january.counting).toBe(0)
  })

  it('has no numbers for a post that never went up', async () => {
    const draft = await addPost({ title: 'Borrador', summary: '', categoryIds: [] })
    expect(await readPostStats(draft.id, now)).toBeNull()
    expect(await readPostStats(draft.id + 100, now)).toBeNull()
  })
})
