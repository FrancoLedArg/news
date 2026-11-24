import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { blocksOnSite } from '@/lib/blockStatus'
import type { Block } from '@/payload-types'

import { runDate as day } from '../helpers/runDate'
import { testImageFile } from '../helpers/testImage'

let payload: Payload
let imageId: number
const marker = 'Bloque int'

const createAd = (advertiser: string, extra: Partial<Block> = {}) =>
  payload.create({
    collection: 'blocks',
    data: {
      type: 'ad',
      advertiser: `${marker} ${advertiser}`,
      image: imageId,
      startDate: day(0),
      endDate: day(7),
      location: 'side',
      ...extra,
    },
  })

const cleanup = async () => {
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
}

const ours = (blocks: Block[]) =>
  blocks.filter((b) => b.title?.startsWith(marker)).map((b) => b.title)

describe('Blocks', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await cleanup()
    imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: marker },
        file: await testImageFile({ width: 600, height: 600 }),
      })
    ).id
  })

  afterAll(cleanup)

  it('refuses an ad without run dates, or ending before it starts', async () => {
    await expect(createAd('sin fechas', { startDate: null, endDate: null })).rejects.toThrow(
      'Desde, Hasta',
    )
    await expect(createAd('al revés', { startDate: day(3), endDate: day(1) })).rejects.toThrow(
      'Hasta',
    )
  })

  it('accepts a promo without run dates, and titles it with its name', async () => {
    const promo = await payload.create({
      collection: 'blocks',
      data: { type: 'promo', name: `${marker} Instagram`, image: imageId, location: 'banner' },
    })
    expect(promo.title).toBe(`${marker} Instagram`)
    expect(promo.active).toBe(true)
  })

  it('refuses a link that is not a web address', async () => {
    await expect(createAd('enlace raro', { link: 'javascript:alert(1)' })).rejects.toThrow('Enlace')
  })

  it('shows only active blocks within their run dates, in staff order, per location', async () => {
    const first = await createAd('primera')
    await createAd('apagada', { active: false })
    await createAd('mañana', { startDate: day(1), endDate: day(5) })
    await createAd('ayer', { startDate: day(-5), endDate: day(-1) })
    const second = await createAd('segunda')
    await createAd('banner', { location: 'banner' })

    expect(ours(await blocksOnSite(payload, 'side', new Date()))).toEqual([
      first.title,
      second.title,
    ])
  })

  it('duplicates a block as an inactive copy right after the original', async () => {
    const a = await createAd('A')
    const b = await createAd('B')
    const copy = await payload.duplicate({ collection: 'blocks', id: a.id })
    expect(copy.active).toBe(false)
    expect(copy.location).toBe('side')

    const { docs } = await payload.find({
      collection: 'blocks',
      where: { location: { equals: 'side' }, title: { like: marker } },
      sort: '_order',
      pagination: false,
    })
    const ids = docs.map((d) => d.id)
    expect(ids.indexOf(copy.id)).toBe(ids.indexOf(a.id) + 1)
    expect(ids.indexOf(b.id)).toBe(ids.indexOf(copy.id) + 1)
  })

  describe('widgets', () => {
    const widgets: number[] = []
    afterAll(() => payload.delete({ collection: 'blocks', where: { id: { in: widgets } } }))

    it('creates a weather widget in the side column, one slot tall, with no image', async () => {
      const widget = await payload.create({
        collection: 'blocks',
        data: { type: 'widget', widget: 'weather', location: 'side', slots: 3 },
      })
      widgets.push(widget.id)
      expect(widget.title).toBe('Clima')
      expect(widget.slots).toBe(1)
      expect(widget.active).toBe(true)
    })

    it('refuses a widget in the banner, and a widget without its kind', async () => {
      await expect(
        payload.create({
          collection: 'blocks',
          data: { type: 'widget', widget: 'dollar', location: 'banner' },
        }),
      ).rejects.toThrow('Ubicación')
      await expect(
        payload.create({ collection: 'blocks', data: { type: 'widget', location: 'side' } }),
      ).rejects.toThrow('Widget')
    })

    it('still needs an image for ads and promos', async () => {
      await expect(
        payload.create({
          collection: 'blocks',
          data: { type: 'promo', name: `${marker} sin imagen`, location: 'side' },
        }),
      ).rejects.toThrow('Imagen')
    })
  })
})
