import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload
const name = 'Categoría Ñandú int'

describe('Categories', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'categories', where: { name: { equals: name } } })
  })

  afterAll(async () => {
    await payload.delete({ collection: 'categories', where: { name: { equals: name } } })
  })

  it('makes the slug from the name and updates it when the name changes', async () => {
    const category = await payload.create({ collection: 'categories', data: { name } })
    expect(category.slug).toBe('categoria-nandu-int')

    const renamed = await payload.update({
      collection: 'categories',
      id: category.id,
      data: { name },
    })
    expect(renamed.slug).toBe('categoria-nandu-int')

    const other = await payload.update({
      collection: 'categories',
      id: category.id,
      data: { name: name + ' bis' },
    })
    expect(other.slug).toBe('categoria-nandu-int-bis')
    await payload.update({ collection: 'categories', id: category.id, data: { name } })
  })
})
