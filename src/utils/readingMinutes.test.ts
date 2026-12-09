import { describe, expect, it } from 'vitest'

import { readingMinutes } from '@/utils/readingMinutes'

const paragraph = (words: number) => ({
  type: 'paragraph',
  children: [{ type: 'text', text: Array(words).fill('palabra').join(' ') }],
})

describe("the author line's minutes of reading", () => {
  it('counts the words of the text at 200 a minute, rounding up', () => {
    const body = { root: { type: 'root', children: [paragraph(150), paragraph(150)] } }
    expect(readingMinutes(body)).toBe(2)
  })

  it('says 1 minute for a short or empty text', () => {
    expect(readingMinutes(null)).toBe(1)
    expect(readingMinutes({ root: { type: 'root', children: [paragraph(3)] } })).toBe(1)
  })
})
