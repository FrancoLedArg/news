import { beforeEach, describe, expect, it } from 'vitest'

import {
  addBlock,
  blocksForMap,
  blocksInTrash,
  blocksOnSite,
  deleteBlocksForever,
  duplicateBlock,
  moveBlocks,
  restoreBlocks,
  saveBlock,
  setBlockActive,
  trashBlock,
} from '@/utils/db/blocks'
import { addImage } from '@/utils/db/images'

import { emptyDatabase } from '../../../tests/helpers/db'

// Tuesday 24/11/2026, 18:42 in Argentina.
const now = new Date('2026-11-24T21:42:00Z')

const image = (filename: string) => addImage({ filename, alt: 'Aviso', width: 970, height: 250 })

describe('Blocks on the site', () => {
  beforeEach(emptyDatabase)

  it('shows a place’s active blocks within their run dates, in staff’s order, with their images', async () => {
    const wide = await image('ancho.webp')
    const phone = await image('celular.webp')
    const first = await addBlock({
      type: 'ad',
      location: 'banner',
      advertiser: 'Farmacia',
      imageId: wide.id,
      phoneImageId: phone.id,
      startDate: '2026-11-24',
      endDate: '2026-11-24',
    })
    const second = await addBlock({ type: 'promo', location: 'banner', imageId: wide.id })
    await addBlock({ type: 'ad', location: 'banner', imageId: wide.id, active: false })
    await addBlock({ type: 'ad', location: 'banner', imageId: wide.id, endDate: '2026-11-23' })
    await addBlock({ type: 'ad', location: 'banner', imageId: wide.id, startDate: '2026-11-25' })
    await addBlock({ type: 'widget', location: 'side', widget: 'weather' })

    const shown = await blocksOnSite('banner', now)
    expect(shown.map((b) => b.id)).toEqual([first.id, second.id])
    expect(shown[0].image).toMatchObject({ filename: 'ancho.webp' })
    expect(shown[0].phoneImage).toMatchObject({ filename: 'celular.webp' })
    expect(shown[1].phoneImage).toBeNull()
  })

  it('puts a new block last in its own place', async () => {
    const side1 = await addBlock({ type: 'widget', location: 'side', widget: 'weather' })
    const banner1 = await addBlock({ type: 'promo', location: 'banner' })
    const side2 = await addBlock({ type: 'widget', location: 'side', widget: 'dollar' })
    expect([side1.position, banner1.position, side2.position]).toEqual([1, 1, 2])
    expect((await blocksOnSite('side', now)).map((b) => b.id)).toEqual([side1.id, side2.id])
  })

  it('makes Más leídas 2 slots tall and weather and dollar 1, whatever height they are given', async () => {
    const weather = await addBlock({
      type: 'widget',
      location: 'side',
      widget: 'weather',
      slots: 2,
    })
    const most = await addBlock({ type: 'widget', location: 'side', widget: 'mostRead', slots: 1 })
    const dollar = await addBlock({ type: 'widget', location: 'side', widget: 'dollar' })
    const ad = await addBlock({
      type: 'ad',
      location: 'side',
      imageId: (await image('a.webp')).id,
      slots: 2,
    })
    expect((await blocksOnSite('side', now)).map((b) => [b.id, b.slots])).toEqual([
      [weather.id, 1],
      [most.id, 2],
      [dollar.id, 1],
      [ad.id, 2],
    ])
  })
})

describe('The ads map and the ad panel (#180)', () => {
  beforeEach(emptyDatabase)

  const ids = (rows: { id: number }[]) => rows.map((b) => b.id)
  const run = { startDate: '2026-11-01', endDate: '2026-11-30' }

  it('creates a block last in its place, and applies each type’s rules', async () => {
    const img = await image('a.webp')
    const first = await saveBlock({ location: 'side', type: 'widget', widget: 'mostRead' })
    const ad = await saveBlock({
      location: 'side',
      type: 'ad',
      name: 'Óptica Visión',
      link: 'https://example.com',
      ...run,
      slots: 2,
      imageId: img.id,
      phoneImageId: img.id,
    })
    expect(first).toMatchObject({ position: 1, slots: 2, widget: 'mostRead' })
    // The advertiser goes in its own column; a side ad has no phone image.
    expect(ad).toMatchObject({ position: 2, slots: 2, advertiser: 'Óptica Visión', name: null })
    expect(ad.phoneImageId).toBeNull()

    const banner = await saveBlock({
      location: 'banner',
      type: 'promo',
      name: 'Boletín',
      slots: 3,
      imageId: img.id,
      phoneImageId: img.id,
    })
    expect(banner).toMatchObject({ position: 1, slots: 1, name: 'Boletín', advertiser: null })
    expect(banner.phoneImageId).toBe(img.id)
  })

  it('refuses a block that breaks the panel’s rules', async () => {
    const img = await image('a.webp')
    await expect(
      saveBlock({ location: 'banner', type: 'widget', widget: 'weather' }),
    ).rejects.toThrow('columna lateral')
    await expect(
      saveBlock({ location: 'side', type: 'ad', name: 'X', imageId: img.id }),
    ).rejects.toThrow('Falta la fecha de inicio.')
    await expect(
      saveBlock({
        location: 'side',
        type: 'promo',
        name: 'X',
        imageId: img.id,
        link: 'javascript:alert(1)',
      }),
    ).rejects.toThrow('https://')
    await expect(saveBlock({ location: 'side', type: 'promo', name: 'X' })).rejects.toThrow(
      'Falta la imagen.',
    )
    await expect(
      saveBlock({
        location: 'side',
        type: 'ad',
        name: 'X',
        imageId: img.id,
        ...run,
        endDate: '2026-10-01',
      }),
    ).rejects.toThrow('anterior')
  })

  it('updates a block in its place: the place never changes, and a widget stays a widget', async () => {
    const img = await image('a.webp')
    const ad = await saveBlock({
      location: 'side',
      type: 'ad',
      name: 'Gym',
      ...run,
      imageId: img.id,
    })
    const saved = await saveBlock({
      id: ad.id,
      location: 'banner',
      type: 'promo',
      name: 'Gym propio',
      slots: 3,
      imageId: img.id,
    })
    expect(saved).toMatchObject({
      id: ad.id,
      location: 'side',
      position: 1,
      type: 'promo',
      name: 'Gym propio',
      advertiser: null,
      slots: 3,
      startDate: null,
    })
    const widget = await saveBlock({ location: 'side', type: 'widget', widget: 'weather' })
    await expect(
      saveBlock({ id: widget.id, location: 'side', type: 'promo', name: 'X', imageId: img.id }),
    ).rejects.toThrow()
  })

  it('switches a block off and on at once', async () => {
    const block = await addBlock({ type: 'widget', location: 'side', widget: 'weather' })
    await setBlockActive(block.id, false)
    expect(await blocksOnSite('side', now)).toEqual([])
    await setBlockActive(block.id, true)
    expect(ids(await blocksOnSite('side', now))).toEqual([block.id])
  })

  it('saves a drop by renumbering its place; blocks off the map go after, other places stay', async () => {
    const a = await addBlock({ type: 'widget', location: 'side', widget: 'weather' })
    const ended = await addBlock({ type: 'promo', location: 'side', endDate: '2026-01-01' })
    const b = await addBlock({ type: 'widget', location: 'side', widget: 'dollar' })
    const c = await addBlock({ type: 'widget', location: 'side', widget: 'mostRead' })
    const banner = await addBlock({ type: 'promo', location: 'banner' })

    await moveBlocks('side', [c.id, a.id, b.id])
    const map = await blocksForMap()
    expect(map.filter((x) => x.location === 'side').map((x) => [x.id, x.position])).toEqual([
      [c.id, 1],
      [a.id, 2],
      [b.id, 3],
      [ended.id, 4],
    ])
    expect(map.find((x) => x.id === banner.id)?.position).toBe(1)

    // A block from another place, or one sent twice, means the map is out of date.
    await expect(moveBlocks('side', [banner.id, a.id])).rejects.toThrow()
    await expect(moveBlocks('side', [a.id, a.id])).rejects.toThrow()
  })

  it('sends a block to the Papelera and back as Inactiva, last in its place; Deshacer puts it back as it was', async () => {
    const a = await addBlock({ type: 'widget', location: 'side', widget: 'weather' })
    const b = await addBlock({ type: 'widget', location: 'side', widget: 'dollar' })
    await trashBlock(a.id)
    expect(ids(await blocksOnSite('side', now))).toEqual([b.id])
    expect(ids(await blocksForMap())).toEqual([b.id])
    expect(ids(await blocksInTrash())).toEqual([a.id])

    await restoreBlocks([a.id], { asBefore: true })
    expect(ids(await blocksOnSite('side', now))).toEqual([a.id, b.id])

    await trashBlock(a.id)
    await restoreBlocks([a.id])
    expect((await blocksForMap()).find((x) => x.id === a.id)).toMatchObject({
      active: false,
      position: 3,
      deletedAt: null,
    })
  })

  it('deletes forever only blocks already in the Papelera', async () => {
    const a = await addBlock({ type: 'widget', location: 'side', widget: 'weather' })
    const b = await addBlock({ type: 'widget', location: 'side', widget: 'dollar' })
    await trashBlock(a.id)
    await deleteBlocksForever([a.id, b.id])
    expect(await blocksInTrash()).toEqual([])
    expect(ids(await blocksForMap())).toEqual([b.id])
  })

  it('duplicates a block as an Inactiva copy, last in its place', async () => {
    const img = await image('a.webp')
    const ad = await saveBlock({
      location: 'banner',
      type: 'ad',
      name: 'Corralón',
      ...run,
      imageId: img.id,
    })
    await addBlock({ type: 'promo', location: 'banner' })
    const copy = await duplicateBlock(ad.id)
    expect(copy).toMatchObject({
      advertiser: 'Corralón',
      imageId: img.id,
      endDate: '2026-11-30',
      active: false,
      position: 3,
    })
    expect(copy.id).not.toBe(ad.id)
  })

  it('reads the map with images, in each place’s order', async () => {
    const img = await image('a.webp')
    const side = await addBlock({ type: 'promo', location: 'side', imageId: img.id })
    const banner = await addBlock({ type: 'promo', location: 'banner' })
    const map = await blocksForMap()
    expect(ids(map)).toEqual([banner.id, side.id])
    expect(map[1].image).toMatchObject({ filename: 'a.webp', width: 970 })
  })
})
