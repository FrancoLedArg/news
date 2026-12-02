import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { isLive, postStatus, postStatusWhere } from '@/lib/postStatus'

import { testImageFile } from '../helpers/testImage'

let payload: Payload
let staffId: number
let categoryId: number
let imageId: number

const staff = {
  name: 'Autora int',
  email: 'int-posts-staff@example.com',
}
const marker = 'Nota int'
const byMarker = { title: { like: marker } }

const summary = 'Resumen de prueba'
const create = (title: string, extra: Record<string, unknown> = {}) =>
  payload.create({
    collection: 'posts',
    data: { title: `${marker} ${title}`, ...extra },
    draft: true,
    user: { collection: 'staff', id: staffId } as never,
  })

const publish = (id: number, extra: Record<string, unknown> = {}) =>
  payload.update({
    collection: 'posts',
    id,
    data: {
      summary,
      categories: [categoryId],
      coverImage: imageId,
      _status: 'published',
      ...extra,
    },
  })

describe('Posts', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'posts', where: byMarker, trash: true })
    await payload.delete({ collection: 'staff', where: { email: { equals: staff.email } } })
    await payload.delete({ collection: 'categories', where: { name: { equals: 'Cat posts int' } } })
    staffId = (await payload.create({ collection: 'staff', data: staff })).id
    categoryId = (
      await payload.create({ collection: 'categories', data: { name: 'Cat posts int' } })
    ).id
    imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: 'Imagen posts int' },
        file: await testImageFile({ width: 300, height: 200 }),
      })
    ).id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'posts', where: byMarker, trash: true })
    await payload.delete({ collection: 'staff', where: { email: { equals: staff.email } } })
    await payload.delete({ collection: 'categories', where: { name: { equals: 'Cat posts int' } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: 'Imagen posts int' } } })
  })

  it('saves a draft that has only a title, with the author and no publishedAt', async () => {
    const post = await create('solo titulo')
    expect(post._status).toBe('draft')
    expect(post.author).toMatchObject({ id: staffId })
    expect(post.publishedAt).toBeFalsy()
  })

  it('refuses to publish without summary, naming the field', async () => {
    const post = await create('sin resumen', { categories: [categoryId] })
    await expect(
      payload.update({ collection: 'posts', id: post.id, data: { _status: 'published' } }),
    ).rejects.toThrow(/Bajada/)
  })

  it('refuses to publish without a category, naming the field', async () => {
    const post = await create('sin categoria', { summary })
    await expect(
      payload.update({ collection: 'posts', id: post.id, data: { _status: 'published' } }),
    ).rejects.toThrow(/Categorías/)
  })

  it('refuses to publish without a cover image, naming the field', async () => {
    const post = await create('sin imagen', { summary, categories: [categoryId] })
    await expect(
      payload.update({ collection: 'posts', id: post.id, data: { _status: 'published' } }),
    ).rejects.toThrow(/Imagen principal/)
  })

  it('publishes without Epígrafe, Crédito de la foto and Créditos de la nota, and keeps them when given', async () => {
    const bare = await publish((await create('sin creditos')).id)
    expect(bare._status).toBe('published')
    expect(bare.photoCredit).toBeFalsy()

    const credited = await publish((await create('con creditos')).id, {
      coverCaption: 'El intendente, el lunes.',
      photoCredit: 'Foto: Lucía Paz',
      credits: 'Texto: Martín Ríos',
    })
    expect(credited).toMatchObject({
      coverCaption: 'El intendente, el lunes.',
      photoCredit: 'Foto: Lucía Paz',
      credits: 'Texto: Martín Ríos',
    })
  })

  it('refuses a Título over 80 characters and a Bajada over 200', async () => {
    const post = await create('largo')
    // Keeps the marker, so the clean-up finds it.
    await expect(publish(post.id, { title: `${marker} ${'x'.repeat(80)}` })).rejects.toThrow(
      /Título/,
    )
    await expect(publish(post.id, { summary: 'x'.repeat(201) })).rejects.toThrow(/Bajada/)
  })

  it('shows the form status in the post list words: Pendiente and Publicada (#106)', async () => {
    const { version } = (await config).i18n.translations.es as { version: Record<string, string> }
    // Payload's own Spanish already says Borrador; it says Modificado and Publicado for the other two.
    expect(version).toMatchObject({ changed: 'Pendiente', published: 'Publicada' })
  })

  it('publishes a "Video o red social" only with a YouTube, Instagram, X or Facebook link', async () => {
    const body = (url: string) => ({
      root: {
        type: 'root',
        children: [
          { type: 'block', fields: { id: 'e1', blockType: 'embed', url }, format: '', version: 2 },
        ],
        direction: null,
        format: '',
        indent: 0,
        version: 1,
      },
    })
    const post = await create('video')
    await expect(
      publish(post.id, { body: body('https://www.tiktok.com/@botica/video/1') }),
    ).rejects.toMatchObject({
      data: {
        errors: expect.arrayContaining([
          expect.objectContaining({
            message: 'Pegue un enlace de YouTube, Instagram, X o Facebook.',
          }),
        ]),
      },
    })
    const published = await publish(post.id, { body: body('https://youtu.be/Q4rT8vLmPz0') })
    expect(published._status).toBe('published')
  })

  it('sets publishedAt on first publish and never changes it', async () => {
    const post = await create('fecha')
    const first = await publish(post.id)
    expect(first.publishedAt).toBeTruthy()

    await payload.update({
      collection: 'posts',
      id: post.id,
      data: { _status: 'draft' },
      draft: true,
    })
    const again = await publish(post.id, { publishedAt: '2000-01-01T00:00:00.000Z' })
    expect(again.publishedAt).toBe(first.publishedAt)
  })

  it('makes the slug from the title until the first publish', async () => {
    const post = await create('Ganó Central Córdoba')
    expect(post.slug).toBe('nota-int-gano-central-cordoba')

    const renamed = await payload.update({
      collection: 'posts',
      id: post.id,
      data: { title: `${marker} Otro título` },
      draft: true,
    })
    expect(renamed.slug).toBe('nota-int-otro-titulo')
  })

  it('keeps the slug after publishing, across draft saves, republish and unpublish', async () => {
    const post = await create('slug fijo')
    const published = await publish(post.id)
    expect(published.slug).toBe('nota-int-slug-fijo')

    const draft = await payload.update({
      collection: 'posts',
      id: post.id,
      data: { title: `${marker} Titulo nuevo` },
      draft: true,
    })
    expect(draft.slug).toBe('nota-int-slug-fijo')

    const republished = await publish(post.id)
    expect(republished.title).toBe(`${marker} Titulo nuevo`)
    expect(republished.slug).toBe('nota-int-slug-fijo')

    const unpublished = await payload.update({
      collection: 'posts',
      id: post.id,
      data: { title: `${marker} Otro mas`, _status: 'draft' },
    })
    expect(unpublished.slug).toBe('nota-int-slug-fijo')
  })

  it('adds -2, -3 when the slug is taken by another post', async () => {
    const a = await create('repetida')
    const b = await create('repetida')
    const c = await create('repetida')
    expect([a.slug, b.slug, c.slug]).toEqual([
      'nota-int-repetida',
      'nota-int-repetida-2',
      'nota-int-repetida-3',
    ])
    // saving again does not make a post collide with itself
    const again = await payload.update({
      collection: 'posts',
      id: b.id,
      data: { summary },
      draft: true,
    })
    expect(again.slug).toBe('nota-int-repetida-2')
  })

  it('duplicates a published post and a draft as new drafts with their own address', async () => {
    const published = await publish((await create('para duplicar')).id)
    const draft = await create('borrador para duplicar')

    for (const source of [published, draft]) {
      const copy = await payload.duplicate({
        collection: 'posts',
        id: source.id,
        draft: true,
        user: { collection: 'staff', id: staffId } as never,
      })
      expect(copy.slug).toBe(`${source.slug}-2`)
      expect(copy.publishedAt).toBeFalsy()
      expect(copy._status).toBe('draft')
    }
  })

  it('works out Borrador, Pendiente and Publicada from the latest version, the list filters included', async () => {
    const draft = await create('estado borrador')
    const published = await publish((await create('estado publicada')).id)
    const pending = await publish((await create('estado pendiente')).id)
    await payload.update({
      collection: 'posts',
      id: pending.id,
      data: { title: `${marker} estado pendiente editada` },
      draft: true,
    })
    // Known limit: a post taken off the site also shows as Pendiente.
    const unpublished = await publish((await create('estado despublicada')).id)
    await payload.update({
      collection: 'posts',
      id: unpublished.id,
      data: { _status: 'draft' },
    })

    const expected = {
      [draft.id]: 'draft',
      [published.id]: 'published',
      [pending.id]: 'pending',
      [unpublished.id]: 'pending',
    }
    const ids = Object.keys(expected).map(Number)
    // The admin list reads the latest version of each post, drafts included.
    const { docs } = await payload.find({
      collection: 'posts',
      where: { id: { in: ids } },
      draft: true,
    })
    expect(Object.fromEntries(docs.map((doc) => [doc.id, postStatus(doc)]))).toEqual(expected)

    for (const status of ['draft', 'pending', 'published'] as const) {
      const found = await payload.find({
        collection: 'posts',
        where: { and: [{ id: { in: ids } }, ...postStatusWhere[status]] },
        draft: true,
      })
      expect(found.docs.map((doc) => doc.id).sort()).toEqual(
        ids.filter((id) => expected[id] === status).sort(),
      )
    }
  })

  it('says a post is live only while a published copy is on the site (Ver en el sitio)', async () => {
    const draft = await create('en vivo borrador')
    const published = await publish((await create('en vivo publicada')).id)
    const edited = await publish((await create('en vivo editada')).id)
    await payload.update({
      collection: 'posts',
      id: edited.id,
      data: { title: `${marker} en vivo editada otra vez` },
      draft: true,
    })
    const takenOff = await publish((await create('en vivo despublicada')).id)
    await payload.update({ collection: 'posts', id: takenOff.id, data: { _status: 'draft' } })

    const ids = [draft.id, published.id, edited.id, takenOff.id]
    // As the admin list hands them over: the latest version of each post.
    const { docs } = await payload.find({
      collection: 'posts',
      where: { id: { in: ids } },
      draft: true,
    })
    const live = await Promise.all(docs.map(async (doc) => [doc.id, await isLive(payload, doc)]))
    expect(Object.fromEntries(live)).toEqual({
      [draft.id]: false,
      [published.id]: true,
      [edited.id]: true,
      [takenOff.id]: false,
    })
  })

  it('takes a trashed live post off the site and keeps its address taken', async () => {
    const post = await publish((await create('a la papelera')).id)
    await payload.update({
      collection: 'posts',
      id: post.id,
      data: { deletedAt: new Date().toISOString() },
    })

    // What the public pages ask for: published posts, by address.
    const live = await payload.find({
      collection: 'posts',
      where: { slug: { equals: post.slug }, _status: { equals: 'published' } },
    })
    expect(live.docs).toHaveLength(0)

    // It can come back from the Papelera, so a new post can't take its address.
    const twin = await create('a la papelera')
    expect(twin.slug).toBe(`${post.slug}-2`)
  })

  it('logs a failed cache refresh instead of failing the save', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs') // as inside Next.js, where the refresh is tried; outside a request it fails
    const spy = vi.spyOn(payload.logger, 'error')
    const post = await publish((await create('cache')).id)
    expect(post._status).toBe('published')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
    vi.unstubAllEnvs()
  })

  it('refreshes the site only when a save changes what readers see', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs')
    // Outside a request every refresh attempt fails and is logged, so each log line is one refresh.
    const spy = vi.spyOn(payload.logger, 'error')
    const refreshes = async (save: () => Promise<unknown>) => {
      spy.mockClear()
      await save()
      return spy.mock.calls.length
    }
    const draftSave = (id: number, title: string, autosave = false) =>
      payload.update({
        collection: 'posts',
        id,
        data: { title: `${marker} ${title}` },
        draft: true,
        autosave,
      })

    let id = 0
    expect(await refreshes(async () => (id = (await create('refresco')).id))).toBe(0)
    expect(await refreshes(() => draftSave(id, 'refresco autoguardado', true))).toBe(0)
    expect(await refreshes(() => publish(id))).toBe(1)
    expect(await refreshes(() => draftSave(id, 'refresco cambio', true))).toBe(0)
    expect(await refreshes(() => draftSave(id, 'refresco borrador'))).toBe(0)
    expect(await refreshes(() => publish(id))).toBe(1)
    await draftSave(id, 'refresco otro cambio', true)
    // Payload's Unpublish button sends a non-draft save with _status draft; here a newer draft is pending too.
    expect(
      await refreshes(() =>
        payload.update({ collection: 'posts', id, data: { _status: 'draft' } }),
      ),
    ).toBe(1)
    expect(await refreshes(() => payload.delete({ collection: 'posts', id }))).toBe(1)
    spy.mockRestore()
    vi.unstubAllEnvs()
  })
})
