import { createLocalReq, getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { moveBlock, readAdsMap } from '@/lib/adsMap'
import { blocksOnSite } from '@/lib/blockStatus'
import type { Block } from '@/payload-types'

import { runDate as day } from '../helpers/runDate'
import { testImageFile } from '../helpers/testImage'

let payload: Payload
let imageId: number
const marker = 'Mapa int'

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

const cleanup = () =>
  payload.delete({ collection: 'blocks', where: { title: { like: marker } }, trash: true })

const ours = (blocks: Block[]) =>
  blocks.filter((b) => b.title?.startsWith(marker)).map((b) => b.title!.replace(`${marker} `, ''))
const move = async (input: unknown) => moveBlock(await createLocalReq({}, payload), input)

describe('The ads map', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await cleanup()
    await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
    imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: marker },
        file: await testImageFile({ width: 600, height: 600 }),
      })
    ).id
  })
  beforeEach(cleanup)

  afterAll(async () => {
    await cleanup()
    await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
  })

  it("shows each location in the site's order, and ended blocks apart, newest end first", async () => {
    await createAd('Uno')
    await createAd('Apagada', { active: false })
    await createAd('Arriba', { location: 'banner' })
    await createAd('Vieja', { startDate: day(-30), endDate: day(-10) })
    await createAd('Reciente', { location: 'banner', startDate: day(-30), endDate: day(-1) })
    const map = await readAdsMap(payload, new Date())
    expect(ours(map.side)).toEqual(['Uno', 'Apagada'])
    expect(ours(map.banner)).toEqual(['Arriba'])
    expect(ours(map.ended)).toEqual(['Reciente', 'Vieja'])
    expect(ours(await blocksOnSite(payload, 'side', new Date()))).toEqual(['Uno'])
  })

  it('a drop saves the block between its new neighbours, on the map and the site', async () => {
    const uno = await createAd('Uno')
    const dos = await createAd('Dos')
    const tres = await createAd('Tres')

    await move({ id: tres.id, after: null, before: uno.id })
    expect(ours((await readAdsMap(payload, new Date())).side)).toEqual(['Tres', 'Uno', 'Dos'])
    await move({ id: tres.id, after: dos.id, before: null })
    await move({ id: uno.id, after: dos.id, before: tres.id })
    expect(ours(await blocksOnSite(payload, 'side', new Date()))).toEqual(['Dos', 'Uno', 'Tres'])
  })

  it('refuses a drop next to blocks of the other place, or that are no longer next to each other', async () => {
    const uno = await createAd('Uno')
    const dos = await createAd('Dos')
    const arriba = await createAd('Arriba', { location: 'banner' })
    const changed = 'Otra persona cambió el mapa. Recargue la página para ver los cambios.'

    await expect(move({ id: uno.id, after: arriba.id, before: null })).rejects.toThrow(changed)
    await expect(move({ id: arriba.id, after: null, before: uno.id })).rejects.toThrow(changed)
    await expect(move({ id: uno.id, after: dos.id, before: dos.id })).rejects.toThrow(changed)
    await expect(move({ id: 'uno', after: null, before: null })).rejects.toThrow()
    expect(ours((await readAdsMap(payload, new Date())).side)).toEqual(['Uno', 'Dos'])
    expect(ours((await readAdsMap(payload, new Date())).banner)).toEqual(['Arriba'])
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

  it('a block sent to the Papelera leaves the site and the map, and comes back when restored', async () => {
    const block = await createAd('Papelera')
    await payload.update({
      collection: 'blocks',
      id: block.id,
      data: { deletedAt: new Date().toISOString() },
    })
    expect(ours(await blocksOnSite(payload, 'side', new Date()))).toEqual([])
    expect(ours((await readAdsMap(payload, new Date())).side)).toEqual([])

    await payload.update({
      collection: 'blocks',
      id: block.id,
      data: { deletedAt: null },
      trash: true,
    })
    expect(ours(await blocksOnSite(payload, 'side', new Date()))).toEqual(['Papelera'])
  })
})
