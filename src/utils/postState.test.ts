import { describe, expect, it } from 'vitest'

import { postState } from './postState'

describe('postState', () => {
  const once = new Date('2026-12-01T12:00:00Z')

  it('is Borrador until the first publish, whatever else is set', () => {
    expect(postState({ publishedAt: null, published: false, hasDraft: false })).toBe('borrador')
    expect(postState({ publishedAt: null, published: true, hasDraft: true })).toBe('borrador')
  })

  it('is Publicada on the site with nothing waiting, else Pendiente', () => {
    expect(postState({ publishedAt: once, published: true, hasDraft: false })).toBe('publicada')
    expect(postState({ publishedAt: once, published: true, hasDraft: true })).toBe('pendiente')
    expect(postState({ publishedAt: once, published: false, hasDraft: false })).toBe('pendiente')
  })
})
