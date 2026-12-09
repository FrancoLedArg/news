import { describe, expect, it } from 'vitest'

import { ageLabel } from './ageLabel'

// Argentina is UTC-3 all year, so 15:00Z is 12:00 in Santiago del Estero.
const at = (iso: string) => new Date(iso)

describe('ageLabel', () => {
  it('counts minutes under one hour, with the red square', () => {
    expect(ageLabel(at('2026-11-24T14:20:00Z'), at('2026-11-24T15:00:00Z'))).toEqual({
      text: 'Hace 40 min',
      fresh: true,
    })
  })

  it('loses the square at exactly one hour', () => {
    expect(ageLabel(at('2026-11-24T14:00:00Z'), at('2026-11-24T15:00:00Z'))).toEqual({
      text: 'Hace 1 h',
      fresh: false,
    })
  })

  it('counts whole hours earlier on the same Argentina day', () => {
    expect(ageLabel(at('2026-11-24T12:10:00Z'), at('2026-11-24T15:00:00Z')).text).toBe('Hace 2 h')
  })

  it('says Ayer past Argentina midnight, not UTC midnight', () => {
    // 23:00 on the 23rd and 01:00 on the 24th in Argentina; both are the 24th in UTC.
    expect(ageLabel(at('2026-11-24T02:00:00Z'), at('2026-11-24T04:00:00Z')).text).toBe('Ayer')
    // 22:00 and 23:30 on the 24th in Argentina; the 25th in UTC for the second one.
    expect(ageLabel(at('2026-11-25T01:00:00Z'), at('2026-11-25T02:30:00Z')).text).toBe('Hace 1 h')
  })

  it('keeps counting minutes across midnight under one hour', () => {
    // 23:50 on the 23rd, read at 00:10 on the 24th in Argentina.
    expect(ageLabel(at('2026-11-24T02:50:00Z'), at('2026-11-24T03:10:00Z'))).toEqual({
      text: 'Hace 20 min',
      fresh: true,
    })
  })

  it('shows the date from two days back', () => {
    expect(ageLabel(at('2026-11-22T15:00:00Z'), at('2026-11-24T15:00:00Z'))).toEqual({
      text: '22 nov',
      fresh: false,
    })
    // 23:30 on 1 September in Argentina is already the 2nd in UTC.
    expect(ageLabel(at('2026-09-02T02:30:00Z'), at('2026-11-24T15:00:00Z')).text).toBe('1 sep')
  })

  it('adds the year for an earlier year', () => {
    expect(ageLabel(at('2025-12-30T15:00:00Z'), at('2026-01-05T15:00:00Z')).text).toBe(
      '30 dic 2025',
    )
  })
})
