import { describe, expect, it } from 'vitest'

import { embedLink } from './embedLink'

describe('embedLink', () => {
  it('keeps http(s) links and adds https:// when it was left out', () => {
    expect(embedLink(' https://www.youtube.com/watch?v=Q4rT8vLmPz0 ')).toBe(
      'https://www.youtube.com/watch?v=Q4rT8vLmPz0',
    )
    expect(embedLink('youtube.com/watch?v=Q4rT8vLmPz0')).toBe(
      'https://youtube.com/watch?v=Q4rT8vLmPz0',
    )
    expect(embedLink('vimeo.com/123')).toBe('https://vimeo.com/123')
  })

  it('saves empty for nothing, other kinds of address and junk', () => {
    expect(embedLink('   ')).toBe('')
    expect(embedLink('javascript:alert(1)')).toBe('')
    expect(embedLink('ftp://youtube.com/x')).toBe('')
    expect(embedLink('no es un enlace')).toBe('')
  })
})
