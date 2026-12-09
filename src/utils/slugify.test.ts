import { describe, expect, it } from 'vitest'

import { slugify } from '@/utils/slugify'

describe('slugify', () => {
  it('lowercases, strips accents and joins words with dashes', () => {
    expect(slugify('Ganó Central Córdoba')).toBe('gano-central-cordoba')
  })

  it('collapses punctuation and trims dashes', () => {
    expect(slugify('  ¡Boca, 2-1 a River!  ')).toBe('boca-2-1-a-river')
  })
})
