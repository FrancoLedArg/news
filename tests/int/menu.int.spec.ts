import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { menuCategories } from '@/lib/menuCategories'
import { testImageFile } from '../helpers/testImage'

let payload: Payload
let imageId: number
const marker = 'Menú int'

const cleanup = async () => {
  await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
  await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
}

const category = (name: string) =>
  payload.create({ collection: 'categories', data: { name: `${name} ${marker}` } })

const post = (title: string, categoryId: number, _status: 'draft' | 'published') =>
  payload.create({
    collection: 'posts',
    data: {
      title: `${title} ${marker}`,
      highlight: title,
      summary: 'Bajada',
      coverImage: imageId,
      categories: [categoryId],
      _status,
    },
    draft: _status === 'draft',
  })

const ours = async () =>
  (await menuCategories(payload)).filter((c) => c.name.endsWith(marker)).map((c) => c.name)

describe('Category menu', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await cleanup()
    imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: marker },
        file: await testImageFile({ width: 2000, height: 1125 }),
      })
    ).id
  })

  afterAll(cleanup)

  it('lists only categories with a published post, in staff order', async () => {
    const deportes = await category('Deportes')
    const politica = await category('Política')
    const vacia = await category('Vacía')
    const borrador = await category('Borrador')
    await post('Gol', deportes.id, 'published')
    await post('Elecciones', politica.id, 'published')
    await post('Sin publicar', borrador.id, 'draft')

    expect(await ours()).toEqual([`Deportes ${marker}`, `Política ${marker}`])

    // Staff drag Deportes below Política: a fractional key just after Política's.
    await payload.update({
      collection: 'categories',
      id: deportes.id,
      data: { _order: `${politica._order}V` },
    })
    expect(await ours()).toEqual([`Política ${marker}`, `Deportes ${marker}`])

    await post('Ahora sí', vacia.id, 'published')
    expect(await ours()).toEqual([`Política ${marker}`, `Deportes ${marker}`, `Vacía ${marker}`])
  })
})
