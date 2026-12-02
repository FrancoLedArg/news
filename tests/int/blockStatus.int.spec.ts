import { describe, expect, it } from 'vitest'

import { adCounts, adState, blockStatus, fitsIn, onSite } from '@/lib/blockStatus'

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

describe('adState: the states the ads screens use (#111)', () => {
  const now = argentina('2026-11-25', '12:00:00')
  const run = (start: string, end: string) => ({
    active: true,
    startDate: day(start),
    endDate: day(end),
  })

  it('calls a block "endsSoon" from 7 days before its last day through that day', () => {
    expect(adState(run('2026-11-01', '2026-12-03'), now)).toBe('onSite')
    expect(adState(run('2026-11-01', '2026-12-02'), now)).toBe('endsSoon')
    expect(adState(run('2026-11-01', '2026-11-25'), now)).toBe('endsSoon')
  })

  it('calls a block not yet started "startsSoon", one past its end "ended", a switched-off one "inactive"', () => {
    expect(adState(run('2026-11-26', '2026-12-31'), now)).toBe('startsSoon')
    expect(adState(run('2026-11-01', '2026-11-24'), now)).toBe('ended')
    expect(adState({ ...run('2026-11-01', '2026-11-24'), active: false }, now)).toBe('inactive')
  })

  it('keeps a block with no dates on the site', () => {
    expect(adState({ active: true }, now)).toBe('onSite')
  })
})

describe('adCounts: the start screen’s Publicidad box', () => {
  const now = argentina('2026-11-25', '23:30:00')
  const block = (type: 'ad' | 'promo' | 'widget', start?: string, end?: string, active = true) => ({
    type,
    active,
    startDate: start && day(start),
    endDate: end && day(end),
  })

  it('counts ads and promos by state, never widgets, and flags an ad that ends today', () => {
    const counts = adCounts(
      [
        block('ad', '2026-11-01', '2026-12-31'),
        block('promo'),
        block('ad', '2026-11-01', '2026-11-25'),
        block('ad', '2026-11-01', '2026-11-30'),
        block('promo', '2026-12-01', '2026-12-10'),
        block('ad', '2026-11-01', '2026-12-31', false),
        block('ad', '2026-10-01', '2026-11-20'),
        block('widget'),
        block('widget', undefined, undefined, false),
      ],
      now,
    )
    expect(counts).toEqual({
      onSite: 2,
      endsSoon: 2,
      startsSoon: 1,
      inactive: 1,
      ended: 1,
      endsToday: true,
    })
  })

  it('flags "ends today" by the Argentina day', () => {
    const ad = block('ad', '2026-11-01', '2026-11-26')
    // 23:30 on the 25th in Argentina is already the 26th in UTC.
    expect(adCounts([ad], now).endsToday).toBe(false)
    expect(adCounts([ad], argentina('2026-11-26', '00:30:00')).endsToday).toBe(true)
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
