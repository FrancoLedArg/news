import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { countDraftsAndPending } from '@/lib/postStatus'

import { testImageFile } from '../helpers/testImage'

let payload: Payload
let categoryId: number
let imageId: number

const marker = 'Nota estado int'
const byMarker = { title: { like: marker } }

const draft = (title: string) =>
  payload.create({ collection: 'posts', data: { title: `${marker} ${title}` }, draft: true })
const publish = (id: number) =>
  payload.update({
    collection: 'posts',
    id,
    data: {
      summary: 'Bajada',
      categories: [categoryId],
      coverImage: imageId,
      _status: 'published',
    },
  })

describe('countDraftsAndPending: borradores + pendientes', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'posts', where: byMarker })
    await payload.delete({
      collection: 'categories',
      where: { name: { equals: 'Cat estado int' } },
    })
    categoryId = (
      await payload.create({ collection: 'categories', data: { name: 'Cat estado int' } })
    ).id
    imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: 'Imagen estado int' },
        file: await testImageFile({ width: 300, height: 200 }),
      })
    ).id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'posts', where: byMarker })
    await payload.delete({ collection: 'categories', where: { id: { equals: categoryId } } })
    await payload.delete({ collection: 'images', where: { id: { equals: imageId } } })
  })

  it('counts every post whose latest version is a draft, and not a plain published post', async () => {
    const before = await countDraftsAndPending(payload)

    await draft('borrador')
    const published = await draft('publicada')
    await publish(published.id)
    const pending = await draft('pendiente')
    await publish(pending.id)
    await payload.update({
      collection: 'posts',
      id: pending.id,
      data: { title: `${marker} pendiente, con cambios` },
      draft: true,
    })

    expect((await countDraftsAndPending(payload)) - before).toBe(2)
  })
})
