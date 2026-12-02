import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { addShare, addVisit } from '@/lib/readerCounts'
import { readersToday } from '@/lib/readersToday'

let payload: Payload

const staff = { name: 'Autora inicio', email: 'int-readers-today@example.com', password: 'int-pw' }
const marker = 'Nota inicio lectores int'
// 02:30 UTC on the 26th is still the 25th in Argentina: "today" is Wed 25/11/2003.
const now = new Date('2003-11-26T02:30:00Z')
const at = (time: string) => new Date(`${time}-03:00`)

const clean = async () => {
  await payload.db.drizzle.execute(`delete from reader_site_counts where day like '2003-%'`)
  await payload.db.drizzle.execute(`delete from reader_post_counts where day like '2003-%'`)
  await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
  await payload.delete({ collection: 'staff', where: { email: { equals: staff.email } } })
}

describe("Start screen readers (today's numbers, Argentina time)", () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await clean()
    const staffId = (await payload.create({ collection: 'staff', data: staff })).id
    const post = (
      await payload.create({
        collection: 'posts',
        data: { title: marker },
        draft: true,
        user: { collection: 'staff', id: staffId } as never,
      })
    ).id
    const visit = (time: string, source: 'whatsapp' | 'google' | 'direct', place: string) =>
      addVisit(payload, { post, source, device: 'phone', place }, at(time))

    // Today: 4 visits, 3 shares.
    await visit('2003-11-25T00:00:00', 'whatsapp', 'Santiago del Estero')
    await visit('2003-11-25T12:00:00', 'whatsapp', 'Santiago del Estero')
    await visit('2003-11-25T20:00:00', 'google', 'BR')
    await visit('2003-11-25T23:30:00', 'direct', 'XX')
    await addShare(payload, post, 'whatsapp', at('2003-11-25T09:00:00'))
    await addShare(payload, post, 'copy', at('2003-11-25T23:30:00'))
    await addShare(payload, post, 'facebook', at('2003-11-25T23:30:00'))
    // Yesterday late at night in Argentina, already the 25th in UTC: not today.
    await visit('2003-11-24T23:59:00', 'google', 'Tucumán')
    await addShare(payload, post, 'whatsapp', at('2003-11-24T23:59:00'))
    // 13 days ago is the first day of the line; 14 days ago is not on it.
    await visit('2003-11-12T10:00:00', 'google', 'Tucumán')
    await visit('2003-11-11T10:00:00', 'google', 'Tucumán')
  })

  afterAll(clean)

  it("counts today's visits and shares by the Argentina day", async () => {
    const readers = await readersToday(payload, now)

    expect(readers.visits).toBe(4)
    expect(readers.shares).toBe(3)
  })

  it('gives the last 14 days, oldest first, with zeros on days with no visits and today last', async () => {
    const { days } = await readersToday(payload, now)

    expect(days).toHaveLength(14)
    expect(days[0]).toEqual({ day: '2003-11-12', count: 1 })
    expect(days[1]).toEqual({ day: '2003-11-13', count: 0 })
    expect(days[12]).toEqual({ day: '2003-11-24', count: 1 })
    expect(days[13]).toEqual({ day: '2003-11-25', count: 4 })
  })

  it("splits today's visits by source, every source listed", async () => {
    const { sources } = await readersToday(payload, now)

    expect(sources).toEqual([
      { label: 'WhatsApp', percent: 50 },
      { label: 'Facebook', percent: 0 },
      { label: 'Google', percent: 25 },
      { label: 'Directo', percent: 25 },
      { label: 'Otros', percent: 0 },
    ])
  })

  it("splits today's visits by place: provinces, then the rest of Argentina and abroad, unknown left out", async () => {
    const { places } = await readersToday(payload, now)

    expect(places).toEqual([
      { label: 'Santiago del Estero', percent: 67, other: false },
      { label: 'Otras provincias', percent: 0, other: true },
      { label: 'Fuera de Argentina', percent: 33, other: true },
    ])
  })
})
