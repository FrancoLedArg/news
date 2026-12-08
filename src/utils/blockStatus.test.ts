import { describe, expect, it } from 'vitest'

import { adCounts, adState, blockStatus, fitsIn, onSite, runDays } from '@/utils/blockStatus'

// Run dates are Argentina days, as the blocks table stores them.
const day = (isoDay: string) => isoDay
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

describe('adCounts: the start screen’s Publicidad box', () => {
  const now = argentina('2026-11-25', '23:30:00')
  const block = (type: 'ad' | 'promo' | 'widget', start?: string, end?: string, active = true) => ({
    type,
    active,
    startDate: start && day(start),
    endDate: end && day(end),
  })

  it('counts ads and promos by state, never widgets, and how many end today', () => {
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
      endingSoon: 2,
      startingSoon: 1,
      inactive: 1,
      ended: 1,
      endsToday: 1,
    })
  })

  it('flags "ends today" by the Argentina day', () => {
    const ad = block('ad', '2026-11-01', '2026-11-26')
    // 23:30 on the 25th in Argentina is already the 26th in UTC.
    expect(adCounts([ad], now).endsToday).toBe(0)
    expect(adCounts([ad], argentina('2026-11-26', '00:30:00')).endsToday).toBe(1)
  })
})

describe('adState: the state staff see for a block on the ads map (#111)', () => {
  const now = argentina('2026-11-30', '12:00:00')
  const ending = (endIsoDay: string) => adState({ active: true, endDate: day(endIsoDay) }, now)

  it('calls an active block within its dates, or with none, "En el sitio"', () => {
    expect(adState({ active: true }, now)).toEqual({
      group: 'onSite',
      label: 'En el sitio',
      tone: 'ok',
    })
    expect(ending('2026-12-08').group).toBe('onSite')
  })

  it('says "Vence pronto" from 7 days before the last day, and "Termina hoy" on it', () => {
    expect(ending('2026-12-07')).toEqual({
      group: 'endingSoon',
      label: 'Vence en 7 días',
      tone: 'warn',
    })
    expect(ending('2026-12-01').label).toBe('Vence en 1 día')
    expect(ending('2026-11-30')).toEqual({ group: 'endingSoon', label: 'Termina hoy', tone: 'bad' })
  })

  it('says when a block that has not started starts', () => {
    const later = { ...ad, startDate: day('2026-12-05'), endDate: day('2027-01-04') }
    expect(adState(later, now)).toEqual({
      group: 'startingSoon',
      label: 'Empieza el 5/12',
      tone: 'info',
    })
  })

  it('calls a switched-off block "Inactiva"', () => {
    expect(adState({ active: false }, now)).toEqual({
      group: 'inactive',
      label: 'Inactiva',
      tone: 'off',
    })
  })

  it('files an active block past its last day under Terminadas; a switched-off one stays "Inactiva"', () => {
    expect(ending('2026-11-29')).toEqual({ group: 'ended', label: 'Terminó el 29/11', tone: 'off' })
    expect(adState({ active: false, endDate: day('2026-11-29') }, now).group).toBe('inactive')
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

describe('runDays: how long a run lasts ("Dura N días")', () => {
  it('counts both ends, across months and years', () => {
    expect(runDays('2026-11-30', '2026-11-30')).toBe(1)
    expect(runDays('2026-11-01', '2026-12-31')).toBe(61)
    expect(runDays('2026-12-30', '2027-01-02')).toBe(4)
  })
})
