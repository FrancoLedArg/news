import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { menuCategories } from '@/lib/menuCategories'

let payload: Payload
const marker = 'Menú int'

const cleanup = () =>
  payload.delete({ collection: 'categories', where: { name: { like: marker } } })

const category = (name: string) =>
  payload.create({ collection: 'categories', data: { name: `${name} ${marker}` } })

const ours = async () =>
  (await menuCategories(payload)).filter((c) => c.name.endsWith(marker)).map((c) => c.name)

describe('Category menu', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await cleanup()
  })

  afterAll(cleanup)

  it('lists every category, empty ones too (#94), in staff order', async () => {
    const deportes = await category('Deportes')
    const politica = await category('Política')
    await category('Vacía')

    expect(await ours()).toEqual([`Deportes ${marker}`, `Política ${marker}`, `Vacía ${marker}`])

    // Staff drag Deportes below Política: a fractional key just after Política's.
    await payload.update({
      collection: 'categories',
      id: deportes.id,
      data: { _order: `${politica._order}V` },
    })
    expect(await ours()).toEqual([`Política ${marker}`, `Deportes ${marker}`, `Vacía ${marker}`])
  })
})
