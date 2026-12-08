import { describe, expect, it } from 'vitest'

import { blockFormSchema } from '@/utils/blockInput'

const promo = (link: string) =>
  blockFormSchema.safeParse({ location: 'side', type: 'promo', name: 'X', imageId: 1, link })

describe('blockFormSchema: the ad panel’s link', () => {
  it('takes a full http(s) web address, and nothing else (#166)', () => {
    expect(promo('https://example.com/a').success).toBe(true)
    expect(promo('http://example.com').success).toBe(true)
    expect(promo('').success).toBe(true)
    expect(promo('/publicidad').success).toBe(false)
    expect(promo('ftp://example.com').success).toBe(false)
    expect(promo('//evil.example').success).toBe(false)
    expect(promo('javascript:alert(1)').success).toBe(false)
    expect(promo('example.com').success).toBe(false)
  })
})
