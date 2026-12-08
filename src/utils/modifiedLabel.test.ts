import { describe, expect, it } from 'vitest'

import { modifiedLabel } from './modifiedLabel'

const now = new Date('2026-12-08T15:00:00-03:00')

describe('modifiedLabel', () => {
  it('says how long ago, then the day', () => {
    expect(modifiedLabel(new Date('2026-12-08T14:20:00-03:00'), now)).toBe('Modificado hace 40 min')
    expect(modifiedLabel(new Date('2026-12-08T10:00:00-03:00'), now)).toBe('Modificado hace 5 h')
    expect(modifiedLabel(new Date('2026-12-07T10:00:00-03:00'), now)).toBe('Modificado ayer')
    expect(modifiedLabel(new Date('2026-11-24T10:00:00-03:00'), now)).toBe('Modificado el 24 nov')
  })
})
