import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import type { Post } from '@/payload-types'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { testImageFile } from '../helpers/testImage'

let payload: Payload
let staffId: number
let categoryId: number
let imageId: number
let smallImageId: number

const staff = {
  name: 'Autora int',
  email: 'int-posts-staff@example.com',
  password: 'int-test-password',
}
const marker = 'Nota int'
const byMarker = { title: { like: marker } }

const summary = 'Resumen de prueba'

const text = (t: string) => ({
  type: 'text',
  text: t,
  format: 0,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})
const paragraph = (t: string) => ({
  type: 'paragraph',
  version: 1,
  format: '',
  indent: 0,
  direction: null,
  textFormat: 0,
  children: [text(t)],
})
const block = (fields: Record<string, unknown>) => ({
  type: 'block',
  version: 2,
  format: '',
  fields: { id: crypto.randomUUID().slice(0, 24), blockName: '', ...fields },
})
const richText = (...children: Record<string, unknown>[]) =>
  ({
    root: { type: 'root', version: 1, format: '', indent: 0, direction: null, children },
  }) as unknown as Post['body']
const words = (n: number) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(' ')

// The first problem Payload names when it refuses a save, e.g. "Palabra resaltada: Debe aparecer…".
const refusal = (save: Promise<unknown>) =>
  save.then(
    () => 'saved',
    (e) => e.data?.errors?.map((x: { label?: string; message: string }) => x.message).join(' | '),
  )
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
      highlight: 'Nota',
      categories: [categoryId],
      coverImage: imageId,
      _status: 'published',
      ...extra,
    },
  })

describe('Posts', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'posts', where: byMarker })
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
        file: await testImageFile({ width: 4000, height: 3000 }),
      })
    ).id
    smallImageId = (
      await payload.create({
        collection: 'images',
        data: { alt: 'Imagen posts int' },
        file: await testImageFile({ width: 1500, height: 1000 }),
      })
    ).id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'posts', where: byMarker })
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

  it('refuses to publish without a Palabra resaltada, naming the field', async () => {
    const post = await create('sin resaltada')
    await expect(publish(post.id, { highlight: '' })).rejects.toThrow(/Palabra resaltada/)
  })

  it('refuses a Palabra resaltada that is not in the title as written, or longer than 4 words', async () => {
    const post = await create('Ganó Central Córdoba en casa')
    expect(await refusal(publish(post.id, { highlight: 'central córdoba' }))).toBe(
      'Debe aparecer en el título tal como está escrita.',
    )
    expect(await refusal(publish(post.id, { highlight: 'Ganó Central Córdoba en casa' }))).toBe(
      'Use de 1 a 4 palabras.',
    )
    expect((await publish(post.id, { highlight: 'Central Córdoba' }))._status).toBe('published')
  })

  it('refuses a title over 80 and a Bajada over 200 characters, but a draft keeps them', async () => {
    const post = await create('larga')
    const title = `${marker} ${'x'.repeat(72)}` // 81 characters
    await expect(publish(post.id, { title })).rejects.toThrow(/Título/)
    await expect(publish(post.id, { summary: 'y'.repeat(201) })).rejects.toThrow(/Bajada/)
    const draft = await payload.update({
      collection: 'posts',
      id: post.id,
      data: { title, summary: 'y'.repeat(201) },
      draft: true,
    })
    expect(draft.title).toBe(title)
    expect((await publish(post.id, { title: `${marker} ${'x'.repeat(71)}` }))._status).toBe(
      'published',
    )
  })

  it('refuses a cover photo under 2000 px wide, in Spanish', async () => {
    const post = await create('foto chica')
    expect(await refusal(publish(post.id, { coverImage: smallImageId }))).toBe(
      'La imagen principal debe tener al menos 2000 px de ancho; esta tiene 1500 px.',
    )
  })

  it('refuses to publish a Cita without who said it; a draft keeps it', async () => {
    const body = richText(block({ blockType: 'quote', quote: 'Vamos a ganar' }))
    const post = await create('cita', { body })
    await expect(publish(post.id)).rejects.toThrow(/Texto/)
    const fixed = richText(block({ blockType: 'quote', quote: 'Vamos a ganar', author: 'El DT' }))
    expect((await publish(post.id, { body: fixed }))._status).toBe('published')
  })

  it('works out the reading time when saving: words ÷ 200, at least 1, Pregunta and Cita included', async () => {
    const long = await create('lectura', { body: richText(paragraph(words(1000))) })
    expect(long.readingTime).toBe(5)

    const short = await create('lectura corta')
    expect(short.readingTime).toBe(1)

    const withBlocks = await payload.update({
      collection: 'posts',
      id: short.id,
      data: {
        body: richText(
          paragraph(words(300)),
          block({ blockType: 'question', question: words(100) }),
          block({ blockType: 'quote', quote: words(150), author: 'Ana Díaz' }),
        ),
      },
      draft: true,
    })
    expect(withBlocks.readingTime).toBe(3) // 552 words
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

  it('logs a failed cache refresh instead of failing the save', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs') // as inside Next.js, where the refresh is tried; outside a request it fails
    const spy = vi.spyOn(payload.logger, 'error')
    const post = await create('cache')
    // A draft save changes nothing readers see, so it doesn't refresh (autosave would refresh every 2 seconds).
    expect(spy).not.toHaveBeenCalled()
    expect((await publish(post.id))._status).toBe('published')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
    vi.unstubAllEnvs()
  })
})
