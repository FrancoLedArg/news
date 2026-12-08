import { beforeEach, describe, expect, it } from 'vitest'

import { addCategory } from '@/utils/db/categories'
import { addImage } from '@/utils/db/images'
import {
  addPost,
  adminPostsPage,
  deletePostsForever,
  discardDraft,
  keepReadingPosts,
  livePost,
  livePostsPage,
  openPostsCount,
  postForEdit,
  postsForStats,
  previewPost,
  publishPost,
  restorePosts,
  savePost,
  trashPost,
  unpublishPost,
} from '@/utils/db/posts'
import { addStaff } from '@/utils/db/staff'
import { addVisit, mostReadPosts } from '@/utils/db/readerCounts'
import { Refused } from '@/utils/refused'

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

  it('gives each listed post its author’s name, for Home’s first card (#160)', async () => {
    const author = await addStaff({ name: 'Martín Ríos', email: 'martin@botica.test' })
    await addPost({
      title: 'Firmada',
      summary: 'B',
      categoryIds: [],
      publishedAt: minutesAgo(2),
      authorId: Number(author.id),
    })
    await addPost({ title: 'Sin firma', summary: 'B', categoryIds: [], publishedAt: minutesAgo(1) })
    const { posts } = await livePostsPage({ page: 1, perPage: 12 })
    expect(posts.map((p) => [p.title, p.author])).toEqual([
      ['Sin firma', null],
      ['Firmada', 'Martín Ríos'],
    ])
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

describe('The admin’s post list and Papelera (#176)', () => {
  beforeEach(async () => {
    await emptyDatabase()
    sports = (await addCategory({ name: 'Deportes' })).id
    politics = (await addCategory({ name: 'Política' })).id
  })

  type Filters = Partial<Parameters<typeof adminPostsPage>[0]>
  const list = (filters: Filters = {}) => adminPostsPage({ page: 1, ...filters })
  const titles = async (filters: Filters = {}) => (await list(filters)).posts.map((p) => p.title)

  it('tells Borrador, Pendiente and Publicada apart, and filters by each', async () => {
    await addPost({ title: 'Nunca publicada', summary: 'B', categoryIds: [] })
    await addPost({
      title: 'Con cambios',
      summary: 'B',
      categoryIds: [],
      publishedAt: now,
      draft: { title: 'Nuevo título' },
    })
    await addPost({
      title: 'Despublicada',
      summary: 'B',
      categoryIds: [],
      publishedAt: now,
      published: false,
    })
    await addPost({ title: 'En el sitio', summary: 'B', categoryIds: [], publishedAt: now })

    const { posts } = await list()
    expect(posts.map((p) => [p.title, p.state, p.live])).toEqual([
      ['En el sitio', 'publicada', true],
      ['Despublicada', 'pendiente', false],
      ['Con cambios', 'pendiente', true],
      ['Nunca publicada', 'borrador', false],
    ])
    expect(await titles({ state: 'borradores' })).toEqual(['Nunca publicada'])
    expect(await titles({ state: 'pendientes' })).toEqual(['Despublicada', 'Con cambios'])
    expect(await titles({ state: 'publicadas' })).toEqual(['En el sitio'])
    expect(await openPostsCount()).toBe(3)
  })

  it('sorts by last edit, 25 a page, and counts the whole list', async () => {
    for (let i = 1; i <= 27; i++)
      await addPost({ title: `Nota ${i}`, summary: 'B', categoryIds: [] })
    const first = await list()
    expect(first.total).toBe(27)
    expect(first.posts).toHaveLength(25)
    expect(first.posts[0].title).toBe('Nota 27')
    expect(await titles({ page: 2 })).toEqual(['Nota 2', 'Nota 1'])
  })

  it('searches the title only, without minding capitals or accents, and filters by category', async () => {
    await addPost({ title: 'Ganó Güemes el clásico', summary: 'Política', categoryIds: [sports] })
    await addPost({ title: 'La sesión del Concejo', summary: 'B', categoryIds: [politics, sports] })
    await addPost({ title: '100% de los votos', summary: 'B', categoryIds: [politics] })

    expect(await titles({ q: 'GANO guemes' })).toEqual(['Ganó Güemes el clásico'])
    expect(await titles({ q: 'sesion' })).toEqual(['La sesión del Concejo'])
    expect(await titles({ q: 'política' })).toEqual([])
    expect(await titles({ q: '%' })).toEqual(['100% de los votos'])
    const { posts } = await list({ categoryId: sports })
    expect(posts.map((p) => [p.title, p.category])).toEqual([
      ['La sesión del Concejo', 'Política'],
      ['Ganó Güemes el clásico', 'Deportes'],
    ])
  })

  it('sends a post to the Papelera, off the site and out of the list, keeping its address', async () => {
    const post = await addPost({
      title: 'Choque en la ruta',
      summary: 'B',
      categoryIds: [sports],
      publishedAt: now,
    })
    await trashPost(post.id)

    expect(await livePost('choque-en-la-ruta')).toBeUndefined()
    expect(await titles()).toEqual([])
    expect(await openPostsCount()).toBe(0)
    const trash = await list({ state: 'papelera' })
    expect(trash.posts.map((p) => [p.title, p.state, p.live])).toEqual([
      ['Choque en la ruta', 'publicada', false],
    ])
    expect(trash.posts[0].deletedAt).toBeInstanceOf(Date)
    // The address stays taken while the post is in the Papelera.
    await expect(
      addPost({ title: 'Choque en la ruta', summary: 'B', categoryIds: [] }),
    ).rejects.toThrow()
  })

  it('undoes a send to the Papelera: the post comes back as it was', async () => {
    const post = await addPost({
      title: 'En vivo',
      summary: 'B',
      categoryIds: [],
      publishedAt: now,
    })
    await trashPost(post.id)
    await restorePosts([post.id], { asBefore: true })
    expect(await livePost('en-vivo')).toMatchObject({ id: post.id })
  })

  it('restores posts as Borradores, keeping their address and their latest changes (#142)', async () => {
    const live = await addPost({
      title: 'Estaba publicada',
      summary: 'B',
      categoryIds: [],
      publishedAt: now,
      draft: { title: 'Cambio' },
    })
    const draft = await addPost({ title: 'Era borrador', summary: 'B', categoryIds: [] })
    await trashPost(live.id)
    await trashPost(draft.id)
    await restorePosts([live.id, draft.id])

    expect(await livePost('estaba-publicada')).toBeUndefined()
    expect((await list({ state: 'papelera' })).total).toBe(0)
    const { posts } = await list()
    expect(posts.map((p) => [p.title, p.state, p.slug, p.publishedAt])).toEqual([
      ['Era borrador', 'borrador', 'era-borrador', null],
      ['Cambio', 'borrador', 'estaba-publicada', null],
    ])
    expect(await postForEdit(live.id)).toMatchObject({ summary: 'B', hasDraft: false })
  })

  it('deletes for good only posts already in the Papelera', async () => {
    const trashed = await addPost({ title: 'Repetida', summary: 'B', categoryIds: [sports] })
    await addPost({ title: 'Buena', summary: 'B', categoryIds: [sports] })
    await deletePostsForever([trashed.id])
    expect(await titles()).toEqual(['Buena', 'Repetida'])

    await trashPost(trashed.id)
    await deletePostsForever([trashed.id])
    expect((await list({ state: 'papelera' })).total).toBe(0)
    expect(await titles()).toEqual(['Buena'])
    // Its address is free again.
    const again = await addPost({ title: 'Repetida', summary: 'B', categoryIds: [] })
    expect(again.slug).toBe('repetida')
  })
})

describe('The post form (#177)', () => {
  let writer: number
  beforeEach(async () => {
    await emptyDatabase()
    sports = (await addCategory({ name: 'Deportes' })).id
    politics = (await addCategory({ name: 'Política' })).id
    writer = Number(
      (await addStaff({ name: 'Lucía Paz', email: 'lucia@botica.test', role: 'admin' })).id,
    )
  })

  it('creates a post on the first save, signed by who wrote it, with an address from its title', async () => {
    const { id } = await savePost(
      { title: 'Lluvia en la capital', categoryIds: [politics, sports] },
      writer,
    )

    expect(await postForEdit(id)).toMatchObject({
      title: 'Lluvia en la capital',
      summary: '',
      categoryIds: [politics, sports],
      slug: 'lluvia-en-la-capital',
      author: 'Lucía Paz',
      state: 'borrador',
    })
  })

  it('picks a free address when another post, even one in the Papelera, has it', async () => {
    const old = await addPost({ title: 'Lluvia', summary: 'B', categoryIds: [] })
    await trashPost(old.id)
    const { id } = await savePost({ title: 'Lluvia' }, writer)
    expect((await postForEdit(id))?.slug).toBe('lluvia-2')
    // Saving it again keeps its own address.
    await savePost({ id, title: 'Lluvia' }, writer)
    expect((await postForEdit(id))?.slug).toBe('lluvia-2')
  })

  const paragraph = (text: string) => ({
    root: {
      type: 'root',
      children: [{ type: 'paragraph', children: [{ type: 'text', text, format: 0 }] }],
    },
  })

  it('loads the photos of the text being edited, with their addresses, for the editor', async () => {
    const a = await addImage({ filename: 'a.webp', alt: 'A', width: 1200, height: 675 })
    const b = await addImage({ filename: 'b.webp', alt: 'B', width: 800, height: 800 })
    const photo = (imageId: number) => ({
      root: { type: 'root', children: [{ type: 'photo', imageId, caption: '', credit: '' }] },
    })
    const { id } = await savePost({ body: photo(a.id) }, writer)
    expect((await postForEdit(id))?.photos).toEqual([
      { id: a.id, filename: 'a.webp', alt: 'A', width: 1200, height: 675, url: '/media/a.webp' },
    ])

    // A published post shows its draft's text, so the draft's photos.
    const other = await addPost({
      title: 'Otra',
      summary: 'B',
      categoryIds: [],
      body: photo(a.id),
      draft: { body: photo(b.id) },
    })
    expect((await postForEdit(other.id))?.photos.map((p) => p.url)).toEqual(['/media/b.webp'])
  })

  it('refuses a text the site cannot show, a deep one, and photos or categories that do not exist', async () => {
    const link = paragraph('x')
    link.root.children[0].children = [
      { type: 'link', url: 'javascript:alert(1)', children: [] },
    ] as never
    await expect(savePost({ body: link }, writer)).rejects.toThrow(Refused)

    let deep: object = { type: 'text', text: 'x' }
    for (let i = 0; i < 20_000; i++)
      deep = {
        type: 'list',
        listType: 'bullet',
        children: [{ type: 'listitem', children: [deep] }],
      }
    await expect(
      savePost({ body: { root: { type: 'root', children: [deep] } } }, writer),
    ).rejects.toThrow(Refused)

    const photo = { root: { type: 'root', children: [{ type: 'photo', imageId: 999 }] } }
    await expect(savePost({ body: photo }, writer)).rejects.toThrow(
      'Una de las fotos ya no existe.',
    )
    await expect(savePost({ coverImageId: 999 }, writer)).rejects.toThrow(Refused)
    await expect(savePost({ categoryIds: [999] }, writer)).rejects.toThrow(Refused)
    expect((await adminPostsPage({ page: 1 })).total).toBe(0)
  })

  it('publishes only a complete post, sets the publish time once, and puts it on the site', async () => {
    const { id } = await savePost({ title: 'Lluvia', body: paragraph('Llovió.') }, writer)
    expect(await publishPost(id, now)).toMatchObject({
      missing: ['Categorías', 'Bajada', 'Foto de portada'],
    })
    expect(await livePost('lluvia')).toBeUndefined()

    const cover = await addImage({ filename: 'a.webp', alt: 'A', width: 1200, height: 675 })
    await savePost(
      {
        id,
        title: 'Lluvia',
        summary: 'Mucha.',
        categoryIds: [sports],
        coverImageId: cover.id,
        body: paragraph('Llovió.'),
      },
      writer,
    )
    expect((await publishPost(id, now)).missing).toEqual([])
    expect(await livePost('lluvia')).toMatchObject({
      title: 'Lluvia',
      publishedAt: now,
      author: { name: 'Lucía Paz' },
    })
    expect((await postForEdit(id))?.state).toBe('publicada')
  })

  it('saves changes to a published post aside until Publicar cambios, or drops them with Descartar', async () => {
    const cover = await addImage({ filename: 'a.webp', alt: 'A', width: 1200, height: 675 })
    const live = {
      title: 'Lluvia',
      summary: 'Mucha.',
      categoryIds: [sports],
      coverImageId: cover.id,
    }
    const { id } = await savePost(live, writer)
    await publishPost(id, minutesAgo(60))

    await savePost({ ...live, id, title: 'Lluvia fuerte', categoryIds: [politics, sports] }, writer)
    expect(await postForEdit(id)).toMatchObject({
      title: 'Lluvia fuerte',
      state: 'pendiente',
      slug: 'lluvia',
    })
    expect((await livePost('lluvia'))?.title).toBe('Lluvia')
    expect((await previewPost(id))?.title).toBe('Lluvia fuerte')
    expect((await previewPost(id))?.categories.map((c) => c.name)).toEqual(['Política', 'Deportes'])

    await discardDraft(id)
    expect(await postForEdit(id)).toMatchObject({ title: 'Lluvia', state: 'publicada' })

    await savePost({ ...live, id, title: 'Lluvia fuerte' }, writer)
    // Changed back by hand: nothing waits.
    await savePost({ ...live, id }, writer)
    expect((await postForEdit(id))?.state).toBe('publicada')

    await savePost({ ...live, id, title: 'Lluvia fuerte' }, writer)
    expect((await publishPost(id, now)).missing).toEqual([])
    const post = await livePost('lluvia')
    expect(post).toMatchObject({ title: 'Lluvia fuerte', publishedAt: minutesAgo(60), draft: null })
  })

  it('takes a post off the site with Despublicar, keeping its changes, and Publicar puts it back', async () => {
    const cover = await addImage({ filename: 'a.webp', alt: 'A', width: 1200, height: 675 })
    const live = {
      title: 'Lluvia',
      summary: 'Mucha.',
      categoryIds: [sports],
      coverImageId: cover.id,
    }
    const { id } = await savePost(live, writer)
    await publishPost(id, now)
    await unpublishPost(id)
    expect(await livePost('lluvia')).toBeUndefined()
    expect((await postForEdit(id))?.state).toBe('pendiente')

    await publishPost(id, now)
    expect(await livePost('lluvia')).toBeDefined()
  })

  it('refuses to save a post in the Papelera', async () => {
    const { id } = await savePost({ title: 'Lluvia' }, writer)
    await trashPost(id)
    await expect(savePost({ id, title: 'Otra' }, writer)).rejects.toThrow(
      'La nota está en la Papelera.',
    )
  })
})
