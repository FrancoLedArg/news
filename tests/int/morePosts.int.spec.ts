import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { morePosts } from '@/lib/morePosts'
import config from '@/payload.config'

import { testImageFile } from '../helpers/testImage'

const marker = `Más para leer int ${Date.now()}`
let payload: Payload
let imageId: number

async function categoryNamed(name: string) {
  return (await payload.create({ collection: 'categories', data: { name: `${name} ${marker}` } }))
    .id
}

async function publish(title: string, categories: number[]) {
  return payload.create({
    collection: 'posts',
    data: {
      title: `${title} ${marker}`,
      highlight: title,
      summary: 'Bajada',
      coverImage: imageId,
      categories,
      _status: 'published',
    },
  })
}

describe('morePosts: "Más para leer" under a post', () => {
  beforeAll(async () => {
    payload = await getPayload({ config })
    imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: marker },
        file: await testImageFile({ width: 2000, height: 1125 }),
      })
    ).id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
    await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
  })

  it('the newest of the same main category first, gaps filled from any category, never the post itself', async () => {
    const campo = await categoryNamed('Campo')
    const ciudad = await categoryNamed('Ciudad')
    const older = await publish('Vieja', [campo])
    const other = await publish('Otra', [ciudad])
    const reading = await publish('Leyendo', [campo, ciudad])
    const newest = await publish('Nueva', [ciudad])

    const titles = (await morePosts(payload, reading)).map((p) => p.title)
    // Campo has only one other post; the newest of the whole site fill the gaps.
    expect(titles).toEqual([older.title, newest.title, other.title])
  })

  it('shows only published posts', async () => {
    const huerta = await categoryNamed('Huerta')
    const reading = await publish('Sola', [huerta])
    await payload.create({
      collection: 'posts',
      data: { title: `Borrador ${marker}`, categories: [huerta], _status: 'draft' },
      draft: true,
    })
    const titles = (await morePosts(payload, reading)).map((p) => p.title)
    expect(titles).not.toContain(`Borrador ${marker}`)
    expect(titles).not.toContain(reading.title)
  })
})
