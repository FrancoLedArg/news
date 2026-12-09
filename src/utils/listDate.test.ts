import { describe, expect, it } from 'vitest'

import { listDate } from '@/utils/listDate'

// Friday 27/11/2026, 10:42 in Argentina (UTC-3).
const now = new Date('2026-11-27T13:42:00Z')

describe('listDate', () => {
  it('writes today and yesterday by name, in Argentina time', () => {
    expect(listDate(new Date('2026-11-27T11:40:00Z'), now)).toBe('Hoy 08:40')
    // 01:30 UTC on the 27th is still the 26th in Argentina.
    expect(listDate(new Date('2026-11-27T01:30:00Z'), now)).toBe('Ayer 22:30')
  })

  it('writes the weekday and date this year, and the full date before', () => {
    expect(listDate(new Date('2026-11-25T22:40:00Z'), now)).toBe('Mié 25/11 19:40')
    expect(listDate(new Date('2025-11-25T22:40:00Z'), now)).toBe('25/11/2025 19:40')
  })
})
