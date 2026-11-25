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

const ours = <T extends { name: string }>(list: T[]) =>
  list.filter((c) => c.name.endsWith(marker)).map((c) => c.name.replace(` ${marker}`, ''))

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

    expect(ours((await menuCategories(payload)).main)).toEqual(['Deportes', 'Política'])

    // Staff drag Deportes below Política: a fractional key just after Política's.
    await payload.update({
      collection: 'categories',
      id: deportes.id,
      data: { _order: `${politica._order}V` },
    })
    expect(ours((await menuCategories(payload)).main)).toEqual(['Política', 'Deportes'])

    await post('Ahora sí', vacia.id, 'published')
    expect(ours((await menuCategories(payload)).main)).toEqual(['Política', 'Deportes', 'Vacía'])
  })

  it('puts the first 6 first, each with its newest published post, and lists every category A to Z', async () => {
    await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
    await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
    const names = ['Zonda', 'Ñandú', 'Ámbito', 'Barrio', 'Cultura', 'Deportes', 'Economía']
    const made = []
    for (const name of names) {
      const c = await category(name)
      await post(`Primera de ${name}`, c.id, 'published')
      made.push(c)
    }
    await post('Segunda de Zonda', made[0].id, 'published')
    await post('Borrador de Zonda', made[0].id, 'draft')

    const { main, all } = await menuCategories(payload)

    expect(ours(main)).toEqual(['Zonda', 'Ñandú', 'Ámbito', 'Barrio', 'Cultura', 'Deportes'])
    expect(main[0].newest).toMatchObject({ title: `Segunda de Zonda ${marker}` })
    expect(main[0].newest.slug).toBeTruthy()
    expect(ours(all)).toEqual([
      'Ámbito',
      'Barrio',
      'Cultura',
      'Deportes',
      'Economía',
      'Ñandú',
      'Zonda',
    ])
  })
})
