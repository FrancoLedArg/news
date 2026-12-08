import { describe, expect, it } from 'vitest'

import { socialLinksSchema } from '@/utils/socialLinks'

const empty = { youtube: '', instagram: '', facebook: '' }
const problems = (links: Partial<typeof empty>) => {
  const result = socialLinksSchema.safeParse({ ...empty, ...links })
  return result.success ? [] : result.error.issues.map((i) => [i.path[0], i.message])
}

describe('The Redes form (Datos del sitio, #113)', () => {
  it('takes each network’s own links, with or without www, and empty fields', () => {
    expect(problems({})).toEqual([])
    expect(
      problems({
        youtube: 'https://youtu.be/abc',
        instagram: 'https://instagram.com/botica',
        facebook: 'https://www.facebook.com/botica',
      }),
    ).toEqual([])
    expect(problems({ youtube: 'https://www.youtube.com/@botica' })).toEqual([])
  })

  it('refuses a link to another network or site, and anything that is not a web link', () => {
    expect(problems({ youtube: 'https://www.instagram.com/botica' })).toEqual([
      ['youtube', 'Debe ser un enlace de YouTube (youtube.com o youtu.be).'],
    ])
    expect(problems({ instagram: 'https://instagram.com.evil.example/botica' })).toEqual([
      ['instagram', 'Debe ser un enlace de Instagram (instagram.com).'],
    ])
    expect(problems({ facebook: 'javascript:alert(1)' })).toHaveLength(1)
    expect(problems({ facebook: 'facebook.com/botica' })).toHaveLength(1)
  })

  it('trims spaces around a link', () => {
    expect(socialLinksSchema.parse({ ...empty, youtube: '  https://youtu.be/abc ' })).toEqual({
      ...empty,
      youtube: 'https://youtu.be/abc',
    })
  })
})
