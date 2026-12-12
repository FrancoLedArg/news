import { describe, expect, it } from 'vitest'

import { adminUrl, isAdminHost, safeRedirect } from './adminUrl'

describe('adminUrl', () => {
  it('puts admin. in front of the site address', () => {
    expect(adminUrl('http://localhost:3000')).toBe('http://admin.localhost:3000')
    expect(adminUrl('https://botica.com.ar')).toBe('https://admin.botica.com.ar')
    expect(adminUrl('https://www.botica.com.ar/')).toBe('https://admin.botica.com.ar')
  })

  it('knows the admin host', () => {
    expect(isAdminHost('admin.localhost:3000')).toBe(true)
    expect(isAdminHost('localhost:3000')).toBe(false)
    expect(isAdminHost(null)).toBe(false)
  })
})

describe('safeRedirect', () => {
  it('keeps a path on the admin', () => {
    expect(safeRedirect('/posts?state=trash')).toBe('/posts?state=trash')
  })

  it('sends everything else to the start screen', () => {
    for (const value of [
      undefined,
      ['/posts', '/staff'],
      '',
      'https://evil.com',
      '//evil.com',
      '/\\evil.com',
      '/\t/evil.com',
      'javascript:alert(1)',
    ])
      expect(safeRedirect(value)).toBe('/')
  })
})
