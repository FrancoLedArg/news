import { beforeEach, describe, expect, it } from 'vitest'

import { addCategory } from '@/utils/db/categories'
import { addPost } from '@/utils/db/posts'
import { addShare, addVisit, mostRead, postCounts, siteCounts } from '@/utils/db/readerCounts'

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
