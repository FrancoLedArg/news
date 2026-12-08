import { beforeEach, describe, expect, it } from 'vitest'

import { addCategory } from '@/utils/db/categories'
import { addImage } from '@/utils/db/images'
import { addPost, livePost, livePostsPage, mostReadPosts } from '@/utils/db/posts'
import { addVisit } from '@/utils/db/readerCounts'

import { emptyDatabase } from '../../../tests/helpers/db'

const now = new Date('2026-11-24T21:42:00Z')
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000)

let sports: number
let politics: number

describe('Posts on the site', () => {
  beforeEach(async () => {
    await emptyDatabase()
    sports = (await addCategory({ name: 'Deportes' })).id
    politics = (await addCategory({ name: 'Política' })).id
  })

  it('lists live posts newest first, page by page, and says when there is a next page', async () => {
    for (let i = 1; i <= 5; i++) {
      await addPost({
        title: `Nota ${i}`,
        summary: 'Bajada',
        categoryIds: [sports],
        publishedAt: minutesAgo(10 - i),
      })
    }
    await addPost({ title: 'Borrador', summary: 'Bajada', categoryIds: [sports] })

    const first = await livePostsPage({ page: 1, perPage: 2 })
    expect(first.posts.map((p) => p.title)).toEqual(['Nota 5', 'Nota 4'])
    expect(first.hasNextPage).toBe(true)
    const last = await livePostsPage({ page: 3, perPage: 2 })
    expect(last.posts.map((p) => p.title)).toEqual(['Nota 1'])
    expect(last.hasNextPage).toBe(false)
  })

  it('lists a category’s posts, its secondary ones too', async () => {
    await addPost({
      title: 'De deportes',
      summary: 'B',
      categoryIds: [sports],
      publishedAt: minutesAgo(3),
    })
    await addPost({
      title: 'De las dos',
      summary: 'B',
      categoryIds: [politics, sports],
      publishedAt: minutesAgo(2),
    })
    await addPost({
      title: 'De política',
      summary: 'B',
      categoryIds: [politics],
      publishedAt: minutesAgo(1),
    })
    const { posts } = await livePostsPage({ page: 1, perPage: 10, categoryId: sports })
    expect(posts.map((p) => p.title)).toEqual(['De las dos', 'De deportes'])
  })

  it('gives a list post its cover image when it has one', async () => {
    const image = await addImage({ filename: 'tapa.webp', alt: 'Tapa', width: 1200, height: 675 })
    await addPost({
      title: 'Con foto',
      summary: 'B',
      categoryIds: [],
      coverImageId: image.id,
      publishedAt: minutesAgo(2),
    })
    await addPost({ title: 'Sin foto', summary: 'B', categoryIds: [], publishedAt: minutesAgo(1) })
    const { posts } = await livePostsPage({ page: 1, perPage: 10 })
    expect(posts.map((p) => [p.title, p.cover?.filename ?? null])).toEqual([
      ['Sin foto', null],
      ['Con foto', 'tapa.webp'],
    ])
  })

  it('opens a live post at its address, with its cover and its categories, main first', async () => {
    const image = await addImage({ filename: 'tapa.webp', alt: 'Tapa', width: 1200, height: 675 })
    const body = { root: { type: 'root', children: [] } }
    await addPost({
      title: 'Ganó el equipo',
      summary: 'Bajada',
      coverImageId: image.id,
      body,
      categoryIds: [politics, sports],
      publishedAt: now,
    })
    const post = await livePost('gano-el-equipo')
    expect(post).toMatchObject({
      title: 'Ganó el equipo',
      body,
      publishedAt: now,
      cover: { alt: 'Tapa' },
    })
    expect(post?.categories.map((c) => c.name)).toEqual(['Política', 'Deportes'])
  })

  it('does not open a post that was never published', async () => {
    await addPost({ title: 'Borrador', summary: 'Bajada', categoryIds: [] })
    expect(await livePost('borrador')).toBeUndefined()
  })

  it('lists Más leídas: the live posts most read in the last 7 days', async () => {
    const a = await addPost({
      title: 'Poco leída',
      summary: 'B',
      categoryIds: [],
      publishedAt: minutesAgo(3),
    })
    const b = await addPost({
      title: 'Muy leída',
      summary: 'B',
      categoryIds: [],
      publishedAt: minutesAgo(2),
    })
    const draft = await addPost({ title: 'Borrador', summary: 'B', categoryIds: [] })
    const visit = (post: number) =>
      addVisit({ post, source: 'direct', device: 'computer', place: 'XX' }, now)
    await visit(a.id)
    await visit(b.id)
    await visit(b.id)
    await visit(draft.id)
    await visit(draft.id)
    await visit(draft.id)
    expect((await mostReadPosts(now)).map((p) => p.title)).toEqual(['Muy leída', 'Poco leída'])
    expect(await mostReadPosts(now, 1)).toHaveLength(1)
  })

  it('lists at most 5 Más leídas, leaves out the Papelera, and gives each its main category and time', async () => {
    const visit = (post: number, times: number) =>
      Promise.all(
        Array.from({ length: times }, () =>
          addVisit({ post, source: 'direct', device: 'computer', place: 'XX' }, now),
        ),
      )
    const trashed = await addPost({
      title: 'En la papelera',
      summary: 'B',
      categoryIds: [sports],
      publishedAt: minutesAgo(90),
      deletedAt: minutesAgo(5),
    })
    await visit(trashed.id, 20)
    for (let i = 1; i <= 6; i++) {
      const post = await addPost({
        title: `Leída ${i}`,
        summary: 'B',
        categoryIds: i === 1 ? [politics, sports] : [sports],
        publishedAt: minutesAgo(i),
      })
      await visit(post.id, 10 - i)
    }

    const most = await mostReadPosts(now)
    expect(most.map((p) => p.title)).toEqual([
      'Leída 1',
      'Leída 2',
      'Leída 3',
      'Leída 4',
      'Leída 5',
    ])
    expect(most[0]).toMatchObject({ category: 'Política', publishedAt: minutesAgo(1) })
    expect(most[1].category).toBe('Deportes')
  })
})
