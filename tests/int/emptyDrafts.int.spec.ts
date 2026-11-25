import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { deleteEmptyDrafts } from '@/lib/emptyDrafts'

let payload: Payload
const marker = 'Nota int vacía'
const tomorrowAndABit = () => new Date(Date.now() + 25 * 3600e3)

describe('deleteEmptyDrafts: posts nobody started', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })
  afterAll(async () => {
    await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
  })

  it('deletes an untitled draft only once it is a day old', async () => {
    const empty = await payload.create({ collection: 'posts', data: {}, draft: true })
    expect(await deleteEmptyDrafts(payload)).toBe(0)
    expect(await deleteEmptyDrafts(payload, tomorrowAndABit())).toBeGreaterThanOrEqual(1)
    await expect(
      payload.findByID({ collection: 'posts', id: empty.id, draft: true }),
    ).rejects.toThrow()
  })

  it('keeps a draft that has a title, however old', async () => {
    const started = await payload.create({
      collection: 'posts',
      data: { title: `${marker} con título` },
      draft: true,
    })
    await deleteEmptyDrafts(payload, tomorrowAndABit())
    const kept = await payload.findByID({ collection: 'posts', id: started.id, draft: true })
    expect(kept.title).toBe(`${marker} con título`)
  })
})
