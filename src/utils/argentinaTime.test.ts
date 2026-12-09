import { describe, expect, it } from 'vitest'

import { addDays, argentinaDay, dayAndMonth, daysBetween, dayStart } from './argentinaTime'

describe('Argentina time', () => {
  it('reads the Argentina day of a moment, 3 hours behind UTC', () => {
    expect(argentinaDay(new Date('2026-12-01T02:59:59Z'))).toBe('2026-11-30')
    expect(argentinaDay(new Date('2026-12-01T03:00:00Z'))).toBe('2026-12-01')
    expect(dayStart('2026-12-01').toISOString()).toBe('2026-12-01T03:00:00.000Z')
  })

  it('counts days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(daysBetween('2026-11-24', '2026-12-01')).toBe(7)
  })

  it('writes a day as day/month', () => {
    expect(dayAndMonth('2026-11-09')).toBe('9/11')
  })
})
