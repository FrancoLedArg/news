import { createLocalReq, getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { readAdsMap, saveAdsMap } from '@/lib/adsMap'
import { blocksOnSite } from '@/lib/blockStatus'
import type { Block } from '@/payload-types'

import { runDate as day } from '../helpers/runDate'
import { testImageFile } from '../helpers/testImage'

let payload: Payload
let imageId: number
const marker = 'Mapa int'

const createAd = (advertiser: string, location: Block['location'] = 'side') =>
  payload.create({
    collection: 'blocks',
    data: {
      type: 'ad',
      advertiser: `${marker} ${advertiser}`,
      image: imageId,
      startDate: day(0),
      endDate: day(7),
      location,
    },
  })

const cleanup = async () => {
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
}

const ours = (blocks: Block[]) =>
  blocks.filter((b) => b.title?.startsWith(marker)).map((b) => b.title!.replace(`${marker} `, ''))
const ids = (blocks: Block[]) => blocks.map((b) => b.id)
const save = async (input: unknown) => saveAdsMap(await createLocalReq({}, payload), input)

describe('The ads map', () => {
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

  it('shows each location in the order the site shows it', async () => {
    await createAd('Uno')
    await createAd('Dos')
    await createAd('Arriba', 'banner')
    const map = await readAdsMap(payload)
    expect(ours(map.side)).toEqual(ours(await blocksOnSite(payload, 'side', new Date())))
    expect(ours(map.banner)).toEqual(['Arriba'])
  })

  it('saves moves and deletes all at once, and a deleted block leaves its image in the library', async () => {
    const map = await readAdsMap(payload)
    const [uno, dos] = map.side.filter((b) => ours([b]).length)
    const others = (blocks: Block[]) => ids(blocks).filter((id) => ![uno.id, dos.id].includes(id))

    await save({
      version: map.version,
      // Dos goes up to the banner, before Arriba; Uno is deleted.
      banner: [dos.id, ...ids(map.banner)],
      side: others(map.side),
      deleted: [uno.id],
    })

    const after = await readAdsMap(payload)
    expect(ours(after.banner)).toEqual(['Dos', 'Arriba'])
    expect(ours(after.side)).toEqual([])
    expect(await payload.findByID({ collection: 'images', id: imageId })).toBeTruthy()
  })

  it('refuses a save when someone changed the map after it was opened, and changes nothing', async () => {
    await createAd('Tres')
    const map = await readAdsMap(payload)
    await createAd('Otra persona')

    await expect(
      save({ version: map.version, banner: ids(map.banner), side: [], deleted: ids(map.side) }),
    ).rejects.toThrow('Otra persona cambió el mapa. Recargá para ver los cambios.')
    expect(ours((await readAdsMap(payload)).side)).toEqual(['Tres', 'Otra persona'])
  })

  it('refuses a save that does not place or delete every block exactly once', async () => {
    const map = await readAdsMap(payload)
    const all = [...ids(map.banner), ...ids(map.side)]
    await expect(
      save({ version: map.version, banner: all, side: [all[0]], deleted: [] }),
    ).rejects.toThrow()
    await expect(
      save({ version: map.version, banner: all.slice(1), side: [], deleted: [] }),
    ).rejects.toThrow()
    await expect(save({ version: map.version, banner: 'todo' })).rejects.toThrow()
    expect(await readAdsMap(payload)).toEqual(map)
  })

  it('keeps a block where the map put it when staff save its form', async () => {
    const block = await createAd('Formulario')
    const staff = { collection: 'staff', id: 1 } as never
    const saved = await payload.update({
      collection: 'blocks',
      id: block.id,
      data: { location: 'banner', _order: '0', advertiser: `${marker} Formulario nuevo` },
      overrideAccess: false,
      user: staff,
    })
    expect(saved.advertiser).toBe(`${marker} Formulario nuevo`)
    expect(saved.location).toBe('side')
    expect(saved._order).toBe(block._order)
  })

  it('refuses a save that puts a widget in the banner, and changes nothing', async () => {
    const widget = await payload.create({
      collection: 'blocks',
      data: { type: 'widget', widget: 'dollar', location: 'side' },
    })
    try {
      const map = await readAdsMap(payload)
      await expect(
        save({
          version: map.version,
          banner: [...ids(map.banner), widget.id],
          side: ids(map.side).filter((id) => id !== widget.id),
          deleted: [],
        }),
      ).rejects.toThrow('Ubicación')
      expect(await readAdsMap(payload)).toEqual(map)
    } finally {
      await payload.delete({ collection: 'blocks', id: widget.id })
    }
  })
})
