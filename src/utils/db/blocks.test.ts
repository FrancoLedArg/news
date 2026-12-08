import { beforeEach, describe, expect, it } from 'vitest'

import { addBlock, blocksOnSite } from '@/utils/db/blocks'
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
