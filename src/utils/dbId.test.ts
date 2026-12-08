import { describe, expect, it } from 'vitest'

import { idParam } from './dbId'

describe('idParam', () => {
  it('reads a row id from the address', () => {
    expect(idParam('12')).toBe(12)
    expect(idParam('2147483647')).toBe(2147483647)
  })

  it('refuses what no row can have, so the page is a 404 and not a database error', () => {
    for (const bad of ['0', '-1', '1.5', '1e3', ' 1', 'abc', '', '2147483648', '99999999999'])
      expect(idParam(bad)).toBeUndefined()
  })
})
