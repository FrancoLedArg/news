import { describe, expect, it } from 'vitest'

import { blockStatus, daysUntil, endsLabel, fitsIn, onSite } from '@/lib/blockStatus'

// The admin's day picker stores the picked day at 12:00 UTC.
const day = (isoDay: string) => `${isoDay}T12:00:00.000Z`
// Argentina is UTC−3 all year.
const argentina = (isoDay: string, time: string) => new Date(`${isoDay}T${time}-03:00`)

const ad = { active: true, startDate: day('2026-11-24'), endDate: day('2026-11-30') }

describe('blockStatus: whether a block is on the site on a date', () => {
  it('shows an active block from 00:00 on its start day to 23:59 on its end day, Argentina time', () => {
    expect(blockStatus(ad, argentina('2026-11-24', '00:00:00'))).toBe(onSite)
    expect(blockStatus(ad, argentina('2026-11-30', '23:59:59'))).toBe(onSite)
  })

  it('says when a block starts, before its start day', () => {
    expect(blockStatus(ad, argentina('2026-11-23', '23:59:59'))).toBe('Empieza el 24/11')
  })

  it('calls a block past its end day "Vencida"', () => {
    expect(blockStatus(ad, argentina('2026-12-01', '00:00:00'))).toBe('Vencida')
  })

  it('calls a switched-off block "Inactiva", whatever its dates', () => {
    expect(blockStatus({ ...ad, active: false }, argentina('2026-11-25', '12:00:00'))).toBe(
      'Inactiva',
    )
  })

  it('shows a block without run dates every day, and honours a single date', () => {
    const now = argentina('2026-11-25', '12:00:00')
    expect(blockStatus({ active: true }, now)).toBe(onSite)
    expect(blockStatus({ active: true, startDate: day('2026-11-20') }, now)).toBe(onSite)
    expect(blockStatus({ active: true, endDate: day('2026-11-24') }, now)).toBe('Vencida')
  })
})

describe('fitsIn: which blocks a location takes', () => {
  it('takes ads and promos in both locations, and widgets only in the side column', () => {
    expect(fitsIn('ad', 'banner')).toBe(true)
    expect(fitsIn('promo', 'banner')).toBe(true)
    expect(fitsIn('ad', 'side')).toBe(true)
    expect(fitsIn('widget', 'side')).toBe(true)
    expect(fitsIn('widget', 'banner')).toBe(false)
  })
})

describe('daysUntil: days left before an ad ends, for the start page', () => {
  it('counts Argentina days, whatever the time', () => {
    const end = new Date(day('2026-11-30'))
    expect(daysUntil(end, argentina('2026-11-30', '23:59:00'))).toBe(0)
    expect(daysUntil(end, argentina('2026-11-29', '00:01:00'))).toBe(1)
    expect(daysUntil(end, argentina('2026-11-23', '21:30:00'))).toBe(7)
    expect(daysUntil(end, argentina('2026-12-01', '00:00:00'))).toBe(-1)
  })

  it('says today and tomorrow in words', () => {
    expect(endsLabel(0)).toBe('Vence hoy')
    expect(endsLabel(1)).toBe('Vence mañana')
    expect(endsLabel(5)).toBe('Vence en 5 días')
  })
})
