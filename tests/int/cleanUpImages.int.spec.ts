import { access } from 'node:fs/promises'
import path from 'node:path'

import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/(frontend)/internal/clean-images/route'
import { cleanUpImages } from '@/lib/cleanUpImages'

import { runDate as day } from '../helpers/runDate'
import { testImageFile } from '../helpers/testImage'

let payload: Payload
let categoryId: number

const marker = 'Limpieza int'
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()

/** An uploaded photo, dated `hours` ago (straight in the database, as Payload sets createdAt itself). */
async function photo(name: string, hours = 25) {
  const image = await payload.create({
    collection: 'images',
    data: { alt: `${marker} ${name}` },
    file: await testImageFile({ width: 1600, height: 900 }),
  })
  await payload.db.updateOne({
    collection: 'images',
    id: image.id,
    data: { createdAt: hoursAgo(hours) },
  })
  return image
}

const exists = async (id: number) =>
  (await payload.count({ collection: 'images', where: { id: { equals: id } } })).totalDocs === 1

/** A post's text with the given photos in it, as the editor saves them. */
const textWith = (...ids: number[]) => ({
  root: {
    type: 'root',
    children: ids.map((id) => ({
      type: 'upload',
      relationTo: 'images',
      value: id,
      fields: {},
      format: '',
      version: 3,
    })),
    direction: null,
    format: '' as const,
    indent: 0,
    version: 1,
  },
})

const draft = (name: string, data: Record<string, unknown> = {}) =>
  payload.create({
    collection: 'posts',
    data: { title: `${marker} ${name}`, ...data },
    draft: true,
  })

const published = (name: string, coverImage: number, data: Record<string, unknown> = {}) =>
  payload.create({
    collection: 'posts',
    data: {
      title: `${marker} ${name}`,
      summary: 'Bajada',
      categories: [categoryId],
      coverImage,
      _status: 'published',
      ...data,
    },
  })

const cleanup = async () => {
  await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } }, trash: true })
  await payload.delete({ collection: 'categories', where: { name: { equals: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

describe('The nightly image clean-up', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await cleanup()
    categoryId = (await payload.create({ collection: 'categories', data: { name: marker } })).id
  })

  afterAll(cleanup)

  it('deletes a photo uploaded more than 24 hours ago that nothing points to, with every size file', async () => {
    const image = await photo('suelta')
    const files = [image.filename, ...Object.values(image.sizes ?? {}).map((s) => s?.filename)]
    // The original and its five sizes.
    expect(files.filter(Boolean)).toHaveLength(6)

    await cleanUpImages(payload)

    expect(await exists(image.id)).toBe(false)
    for (const file of files) {
      await expect(access(path.resolve('media', file!))).rejects.toThrow()
    }
  })

  it('keeps a photo nothing points to yet when it was uploaded less than 24 hours ago', async () => {
    const image = await photo('recién subida', 23)
    await cleanUpImages(payload)
    expect(await exists(image.id)).toBe(true)
  })

  it("keeps a published post's main photo", async () => {
    const image = await photo('principal publicada')
    await published('principal publicada', image.id)
    await cleanUpImages(payload)
    expect(await exists(image.id)).toBe(true)
  })

  it('keeps the main photo of a draft that was never published', async () => {
    const image = await photo('principal borrador')
    await draft('principal borrador', { coverImage: image.id })
    await cleanUpImages(payload)
    expect(await exists(image.id)).toBe(true)
  })

  it("keeps the main photo of a published post's newer draft, which only its version holds", async () => {
    const live = await photo('principal en el sitio')
    const next = await photo('principal del borrador nuevo')
    const post = await published('borrador nuevo', live.id)
    await payload.update({
      collection: 'posts',
      id: post.id,
      data: { coverImage: next.id },
      draft: true,
    })
    await cleanUpImages(payload)
    expect(await exists(live.id)).toBe(true)
    expect(await exists(next.id)).toBe(true)
  })

  it("keeps a photo inside a published post's text", async () => {
    const cover = await photo('principal con texto')
    const inText = await photo('en el texto')
    await published('foto en el texto', cover.id, { body: textWith(inText.id) })
    await cleanUpImages(payload)
    expect(await exists(inText.id)).toBe(true)
  })

  it("keeps a photo inside the text of a published post's newer draft", async () => {
    const cover = await photo('principal texto borrador')
    const inText = await photo('en el texto del borrador')
    const post = await published('texto del borrador', cover.id)
    await payload.update({
      collection: 'posts',
      id: post.id,
      data: { body: textWith(inText.id) },
      draft: true,
    })
    await cleanUpImages(payload)
    expect(await exists(inText.id)).toBe(true)
  })

  it('keeps the main photo and the text photos of a post in the Papelera', async () => {
    const cover = await photo('principal en la papelera')
    const inText = await photo('texto en la papelera')
    const post = await published('en la papelera', cover.id, { body: textWith(inText.id) })
    await payload.update({
      collection: 'posts',
      id: post.id,
      data: { deletedAt: new Date().toISOString() },
    })
    // Older versions from before the Papelera would keep the photos on their own; only trashed copies are left.
    await payload.db.deleteVersions({
      collection: 'posts',
      where: { parent: { equals: post.id }, 'version.deletedAt': { exists: false } },
    })
    await cleanUpImages(payload)
    expect(await exists(cover.id)).toBe(true)
    expect(await exists(inText.id)).toBe(true)
  })

  it('keeps a main photo that only an old version of a post still has', async () => {
    const before = await photo('principal vieja')
    const after = await photo('principal nueva')
    const post = await published('cambió la principal', before.id)
    await payload.update({ collection: 'posts', id: post.id, data: { coverImage: after.id } })
    await cleanUpImages(payload)
    expect(await exists(before.id)).toBe(true)
  })

  it('keeps a text photo that only an old version of a post still has', async () => {
    const cover = await photo('principal texto viejo')
    const inText = await photo('texto viejo')
    const post = await published('quitó la foto del texto', cover.id, {
      body: textWith(inText.id),
    })
    await payload.update({ collection: 'posts', id: post.id, data: { body: textWith() } })
    await cleanUpImages(payload)
    expect(await exists(inText.id)).toBe(true)
  })

  it("keeps a post's photos after Payload has pruned all of its versions", async () => {
    const cover = await photo('principal sin versiones')
    const inText = await photo('texto sin versiones')
    const post = await published('sin versiones', cover.id, { body: textWith(inText.id) })
    await payload.db.deleteVersions({
      collection: 'posts',
      where: { parent: { equals: post.id } },
    })
    await cleanUpImages(payload)
    expect(await exists(cover.id)).toBe(true)
    expect(await exists(inText.id)).toBe(true)
  })

  it('deletes the photos once their post is deleted for good', async () => {
    const cover = await photo('principal borrada')
    const inText = await photo('texto borrado')
    const post = await published('borrada para siempre', cover.id, { body: textWith(inText.id) })
    await payload.delete({ collection: 'posts', id: post.id })
    await cleanUpImages(payload)
    expect(await exists(cover.id)).toBe(false)
    expect(await exists(inText.id)).toBe(false)
  })

  it("keeps an ad's image and its phone image", async () => {
    const image = await photo('publicidad')
    const phoneImage = await photo('publicidad celular')
    await payload.create({
      collection: 'blocks',
      data: {
        type: 'ad',
        advertiser: `${marker} anunciante`,
        image: image.id,
        phoneImage: phoneImage.id,
        startDate: day(0),
        endDate: day(7),
        location: 'banner',
      },
    })
    await cleanUpImages(payload)
    expect(await exists(image.id)).toBe(true)
    expect(await exists(phoneImage.id)).toBe(true)
  })

  it("keeps a promo's image", async () => {
    const image = await photo('promoción')
    await payload.create({
      collection: 'blocks',
      data: { type: 'promo', name: `${marker} promo`, image: image.id, location: 'side' },
    })
    await cleanUpImages(payload)
    expect(await exists(image.id)).toBe(true)
  })

  it('keeps the images of an ad in the Papelera', async () => {
    const image = await photo('publicidad en la papelera')
    const phoneImage = await photo('celular en la papelera')
    const block = await payload.create({
      collection: 'blocks',
      data: {
        type: 'ad',
        advertiser: `${marker} en la papelera`,
        image: image.id,
        phoneImage: phoneImage.id,
        startDate: day(0),
        endDate: day(7),
        location: 'banner',
      },
    })
    await payload.update({
      collection: 'blocks',
      id: block.id,
      data: { deletedAt: new Date().toISOString() },
    })
    await cleanUpImages(payload)
    expect(await exists(image.id)).toBe(true)
    expect(await exists(phoneImage.id)).toBe(true)
  })

  it("runs from the cron container's private address, only with the secret", async () => {
    vi.stubEnv('REFRESH_SECRET', 'secreto-de-prueba')
    const call = (authorization: string) =>
      POST(
        new Request('http://localhost:3000/internal/clean-images', {
          method: 'POST',
          headers: { authorization },
        }),
      )
    const image = await photo('por la dirección')
    try {
      expect((await call('Bearer otro')).status).toBe(401)
      expect(await exists(image.id)).toBe(true)

      const answer = await call('Bearer secreto-de-prueba')
      expect(answer.status).toBe(200)
      expect(await answer.json()).toEqual({ deleted: 1 })
      expect(await exists(image.id)).toBe(false)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
