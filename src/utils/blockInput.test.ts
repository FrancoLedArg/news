import { describe, expect, it } from 'vitest'

import { blockFormSchema } from '@/utils/blockInput'

const promo = (link: string) =>
  blockFormSchema.safeParse({ location: 'side', type: 'promo', name: 'X', imageId: 1, link })

describe('blockFormSchema: the ad panel’s link', () => {
  it('takes a full web address or a page of the site, and nothing else', () => {
    expect(promo('https://example.com/a').success).toBe(true)
    expect(promo('/publicidad').success).toBe(true)
    expect(promo('').success).toBe(true)
    expect(promo('//evil.example').success).toBe(false)
    expect(promo('javascript:alert(1)').success).toBe(false)
    expect(promo('example.com').success).toBe(false)
  })
})
