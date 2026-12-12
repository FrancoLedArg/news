import { describe, expect, it } from 'vitest'

import { firstWeek, period, periodName, placeShares, publishSlots } from '@/utils/stats'

const start = '2026-01-01' // the first counted day

describe('period: the chosen Semana / Mes / Año, compared with the same days of the one before', () => {
  it('compares a month in progress with the same days of the month before', () => {
    const p = period('month', '2026-11-15', '2026-11-15', start)
    expect(p).toMatchObject({ from: '2026-11-01', to: '2026-11-15', label: 'Noviembre 2026' })
    expect(p.prev).toEqual({ from: '2026-10-01', to: '2026-10-15', end: '2026-10-31' })
    expect(p.vs).toBe('el 1 al 15 de octubre')
    expect(p.current).toBe(true)
    expect(p.next).toBeNull()
  })

  it('compares a whole month with the whole month before, even a shorter one', () => {
    const p = period('month', '2026-03-10', '2026-11-15', start)
    expect(p).toMatchObject({ from: '2026-03-01', to: '2026-03-31', current: false })
    expect(p.prev).toMatchObject({ from: '2026-02-01', to: '2026-02-28' })
    expect(p.vs).toBe('febrero')
    expect(p.back).toBe('2026-02-01')
    expect(p.next).toBe('2026-04-01')
  })

  it('runs a week from Monday to Sunday', () => {
    // Wednesday 2/12/2026
    const p = period('week', '2026-12-02', '2026-12-02', start)
    expect(p).toMatchObject({ from: '2026-11-30', to: '2026-12-02', end: '2026-12-06' })
    expect(p.prev).toMatchObject({ from: '2026-11-23', to: '2026-11-25' })
    expect(p.label).toBe('30/11 al 6/12')
    expect(p.vs).toBe('los mismos días de la semana anterior')
  })

  it('has no comparison and no step back before the counting started', () => {
    const year = period('year', '2026-06-01', '2026-12-02', start)
    expect(year).toMatchObject({ from: '2026-01-01', to: '2026-12-02', label: '2026' })
    expect(year.prev).toBeNull()
    expect(year.back).toBeNull()

    const firstMonth = period('month', '2026-01-20', '2026-12-02', start)
    expect(firstMonth.prev).toBeNull()
    expect(firstMonth.back).toBeNull()
  })

  it('never goes past today', () => {
    expect(period('month', '2027-02-01', '2026-12-02', start).from).toBe('2026-12-01')
  })
})

describe("firstWeek: a post's first 7 days", () => {
  it('is the publish day plus the 6 after it, in Argentina time', () => {
    // 01:30 UTC on the 10th is still the 9th in Argentina.
    expect(firstWeek('2026-11-10T01:30:00.000Z')).toEqual({ from: '2026-11-09', to: '2026-11-15' })
    expect(firstWeek('2026-11-28T15:00:00.000Z')).toEqual({ from: '2026-11-28', to: '2026-12-04' })
  })
})

describe('publishSlots: average first-7-days visits by publish hour or weekday', () => {
  // Argentina time is UTC−3: 09:00 there is 12:00 UTC.
  const at = (day: string, time: string, firstWeekVisits: number) => ({
    publishedAt: new Date(`${day}T${time}-03:00`).toISOString(),
    firstWeekVisits,
  })

  it('marks slots with fewer than 5 posts and picks the best among the rest', () => {
    const morning = [1, 2, 3, 4, 5].map((n) => at(`2026-11-0${n}`, '09:15:00', 1000))
    const night = [1, 2].map((n) => at(`2026-11-0${n}`, '21:00:00', 5000))
    const slots = publishSlots([...morning, ...night], 'hour')

    expect(slots.map((s) => s.label)).toEqual([
      '00–06',
      '6–8',
      '8–10',
      '10–12',
      '12–14',
      '14–16',
      '16–18',
      '18–20',
      '20–24',
    ])
    expect(slots[2]).toMatchObject({ posts: 5, average: 1000, few: false, best: true })
    expect(slots[8]).toMatchObject({ posts: 2, average: 5000, few: true, best: false })
  })

  it('puts posts from midnight to 6 a.m. in their own slot (#171)', () => {
    const slots = publishSlots([at('2026-11-02', '02:10:00', 700)], 'hour')
    expect(slots[0]).toMatchObject({ label: '00–06', posts: 1, average: 700 })
  })

  it('has no best slot when none has 5 posts', () => {
    const slots = publishSlots([at('2026-11-02', '09:00:00', 1000)], 'weekday')
    expect(slots.map((s) => s.label)).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'])
    expect(slots[0]).toMatchObject({ posts: 1, few: true })
    expect(slots.some((s) => s.best)).toBe(false)
  })
})

describe('placeShares: Desde dónde leen', () => {
  it('lists the top 4 provinces, the rest of Argentina, abroad, then unknown places as their own row (#171)', () => {
    const shares = placeShares([
      { key: 'Santiago del Estero', count: 50 },
      { key: 'Tucumán', count: 10 },
      { key: 'Córdoba', count: 5 },
      { key: 'Salta', count: 5 },
      { key: 'Jujuy', count: 5 },
      { key: 'Chaco', count: 4 },
      { key: 'AR', count: 6 }, // Argentina, province unknown
      { key: 'BR', count: 10 },
      { key: 'XX', count: 5 },
    ])
    expect(shares.map((s) => [s.label, s.percent])).toEqual([
      ['Santiago del Estero', 50],
      ['Tucumán', 10],
      ['Córdoba', 5],
      ['Salta', 5],
      ['Otras provincias', 15],
      ['Fuera de Argentina', 10],
      ['Ubicación desconocida', 5],
    ])
  })

  it('leaves the unknown row out when every place is known', () => {
    const shares = placeShares([{ key: 'Tucumán', count: 3 }])
    expect(shares.map((s) => s.label)).toEqual([
      'Tucumán',
      'Otras provincias',
      'Fuera de Argentina',
    ])
  })
})

describe('periodName: what a "promedio" line compares against (#171)', () => {
  it('names the shown period', () => {
    expect(periodName(period('month', '2026-11-15', '2026-11-20', start))).toBe('noviembre de 2026')
    expect(periodName(period('week', '2026-12-02', '2026-12-02', start))).toBe(
      'la semana del 30/11 al 6/12',
    )
    expect(periodName(period('year', '2026-06-01', '2026-12-02', start))).toBe('2026')
  })
})
