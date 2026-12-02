import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { endingTodayCount } from '@/lib/blockStatus'
import { openPostsCount } from '@/lib/postStatus'

import { runDate as day } from '../helpers/runDate'
import { testImageFile } from '../helpers/testImage'

let payload: Payload
let imageId: number
let categoryId: number
const marker = 'Menú admin int'

const cleanup = async () => {
  await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } } })
  await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
}

const createPost = (title: string, _status: 'draft' | 'published') =>
  payload.create({
    collection: 'posts',
    data: {
      title: `${title} ${marker}`,
      summary: 'Bajada',
      coverImage: imageId,
      categories: [categoryId],
      _status,
    },
    draft: _status === 'draft',
  })

const createAd = (advertiser: string, endDate: string, active = true) =>
  payload.create({
    collection: 'blocks',
    data: {
      type: 'ad',
      advertiser: `${marker} ${advertiser}`,
      image: imageId,
      startDate: day(-3),
      endDate,
      active,
      location: 'side',
    },
  })

describe('Admin menu counts', () => {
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
    categoryId = (await payload.create({ collection: 'categories', data: { name: marker } })).id
  })

  afterAll(cleanup)

  it('Notas counts borradores and published posts with changes not yet live, not plain published ones', async () => {
    const before = await openPostsCount(payload)

    await createPost('Borrador', 'draft')
    await createPost('Publicada', 'published')
    const changed = await createPost('Publicada con cambios', 'published')
    await payload.update({
      collection: 'posts',
      id: changed.id,
      data: { title: `Cambio sin publicar ${marker}`, _status: 'draft' },
      draft: true,
    })

    expect(await openPostsCount(payload)).toBe(before + 2)
  })

  it('Notas leaves out posts in the Papelera', async () => {
    const before = await openPostsCount(payload)
    const draft = await createPost('Borrador a la papelera', 'draft')
    expect(await openPostsCount(payload)).toBe(before + 1)

    await payload.update({
      collection: 'posts',
      id: draft.id,
      data: { deletedAt: new Date().toISOString() },
      draft: true,
    })
    expect(await openPostsCount(payload)).toBe(before)
  })

  it('Publicidad counts active blocks whose run ends today in Argentina', async () => {
    const now = new Date()
    const before = await endingTodayCount(payload, now)

    await createAd('Termina hoy', day(0))
    await createAd('Termina mañana', day(1))
    await createAd('Terminó ayer', day(-1))
    await createAd('Termina hoy, inactiva', day(0), false)

    expect(await endingTodayCount(payload, now)).toBe(before + 1)
  })

  it('uses the Argentina day, not the UTC one', async () => {
    await createAd('Termina el 10/03', '2027-03-10T12:00:00.000Z')
    // 01:30 UTC on the 11th is still 22:30 on the 10th in Argentina.
    const lateEvening = new Date('2027-03-11T01:30:00.000Z')
    const nextMorning = new Date('2027-03-11T12:00:00.000Z')
    expect(await endingTodayCount(payload, lateEvening)).toBe(
      (await endingTodayCount(payload, nextMorning)) + 1,
    )
  })
})
