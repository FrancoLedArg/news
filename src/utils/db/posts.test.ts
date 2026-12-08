import { beforeEach, describe, expect, it } from 'vitest'

import { addCategory } from '@/utils/db/categories'
import { addImage } from '@/utils/db/images'
import {
  addPost,
  keepReadingPosts,
  livePost,
  livePostsPage,
  mostReadPosts,
  openPostsCount,
  postsForStats,
} from '@/utils/db/posts'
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

  it('lists live posts newest first, page by page, with the number of live posts', async () => {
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
    expect(first.total).toBe(5)
    const last = await livePostsPage({ page: 3, perPage: 2 })
    expect(last.posts.map((p) => p.title)).toEqual(['Nota 1'])
    expect(last.total).toBe(5)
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
    const { posts, total } = await livePostsPage({ page: 1, perPage: 10, categoryId: sports })
    expect(posts.map((p) => p.title)).toEqual(['De las dos', 'De deportes'])
    expect(total).toBe(2)
  })

  it('gives a list post its first category and its publishing time, even on another category’s page', async () => {
    await addPost({
      title: 'De las dos',
      summary: 'B',
      categoryIds: [politics, sports],
      publishedAt: minutesAgo(2),
    })
    await addPost({ title: 'Sin categoría', summary: 'B', categoryIds: [], publishedAt: now })
    const home = await livePostsPage({ page: 1, perPage: 10 })
    expect(home.posts.map((p) => [p.title, p.category, p.publishedAt])).toEqual([
      ['Sin categoría', null, now],
      ['De las dos', 'Política', minutesAgo(2)],
    ])
    const sportsPage = await livePostsPage({ page: 1, perPage: 10, categoryId: sports })
    expect(sportsPage.posts[0].category).toBe('Política')
  })

  it('counts no posts in an empty category', async () => {
    expect(await livePostsPage({ page: 1, perPage: 12, categoryId: sports })).toEqual({
      posts: [],
      total: 0,
    })
  })

  it('picks Seguí leyendo: the 3 newest of the post’s main category, never the post itself', async () => {
    const add = (title: string, categoryIds: number[], minutes: number) =>
      addPost({ title, summary: 'B', categoryIds, publishedAt: minutesAgo(minutes) })
    await add('Deportes vieja', [sports], 50)
    await add('Deportes 3', [sports], 40)
    await add('Deportes 2', [politics, sports], 30)
    const post = await add('La nota', [sports], 20)
    await add('Deportes 1', [sports], 10)
    await add('Política nueva', [politics], 1)
    await addPost({ title: 'Borrador', summary: 'B', categoryIds: [sports] })
    const picked = await keepReadingPosts({ id: post.id, mainCategoryId: sports })
    expect(picked.map((p) => p.title)).toEqual(['Deportes 1', 'Deportes 2', 'Deportes 3'])
  })

  it('fills Seguí leyendo with the newest posts of any category when the main one has too few', async () => {
    const add = (title: string, categoryIds: number[], minutes: number) =>
      addPost({ title, summary: 'B', categoryIds, publishedAt: minutesAgo(minutes) })
    await add('Política vieja', [politics], 50)
    await add('Política 2', [politics], 40)
    const post = await add('La nota', [sports], 30)
    await add('Deportes 1', [sports], 20)
    await add('Política 1', [politics], 10)
    const picked = await keepReadingPosts({ id: post.id, mainCategoryId: sports })
    expect(picked.map((p) => p.title)).toEqual(['Deportes 1', 'Política 1', 'Política 2'])
    // A post with no category gets the newest posts.
    const lonely = await add('Sin categoría', [], 5)
    const newest = await keepReadingPosts({ id: lonely.id, mainCategoryId: undefined })
    expect(newest.map((p) => p.title)).toEqual(['Política 1', 'Deportes 1', 'La nota'])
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

describe('Posts for the start screen and Estadísticas', () => {
  beforeEach(async () => {
    await emptyDatabase()
    sports = (await addCategory({ name: 'Deportes' })).id
    politics = (await addCategory({ name: 'Política' })).id
  })

  it('counts borradores and pendientes, not published posts without changes or the Papelera', async () => {
    await addPost({ title: 'Borrador', summary: '', categoryIds: [] })
    await addPost({
      title: 'Pendiente',
      summary: 'B',
      categoryIds: [],
      publishedAt: now,
      draft: {},
    })
    await addPost({ title: 'Publicada', summary: 'B', categoryIds: [], publishedAt: now })
    await addPost({ title: 'Tirada', summary: '', categoryIds: [], deletedAt: now })

    expect(await openPostsCount()).toBe(2)
  })

  it('reads posts that went up between two Argentina days, with their categories in order', async () => {
    const at = (time: string) => new Date(`${time}-03:00`)
    const inside = await addPost({
      title: 'Dentro',
      summary: 'B',
      categoryIds: [politics, sports],
      publishedAt: at('2026-11-01T00:10:00'),
    })
    await addPost({
      title: 'Antes',
      summary: 'B',
      categoryIds: [],
      publishedAt: at('2026-10-31T23:50:00'),
    })
    await addPost({ title: 'Borrador', summary: '', categoryIds: [] })
    await addPost({
      title: 'Tirada',
      summary: 'B',
      categoryIds: [],
      publishedAt: at('2026-11-02T10:00:00'),
      deletedAt: now,
    })

    const rows = await postsForStats({ from: '2026-11-01', to: '2026-11-30' })
    expect(rows).toEqual([
      {
        id: inside.id,
        title: 'Dentro',
        slug: inside.slug,
        published: true,
        publishedAt: at('2026-11-01T00:10:00'),
        categories: ['Política', 'Deportes'],
      },
    ])
    expect((await postsForStats({ ids: [inside.id] })).map((p) => p.title)).toEqual(['Dentro'])
  })
})
