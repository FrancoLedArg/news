import { describe, expect, it } from 'vitest'

import { readerSource } from '@/utils/readerSource'

describe('readerSource: where a reader came from', () => {
  it.each([
    ['https://l.facebook.com/', 'facebook'],
    ['https://m.facebook.com/', 'facebook'],
    ['android-app://com.facebook.katana/', 'facebook'],
    ['https://www.google.com/', 'google'],
    ['https://www.google.com.ar/', 'google'],
    ['https://news.google.com/', 'google'],
    ['android-app://com.google.android.googlequicksearchbox/', 'google'],
    ['https://web.whatsapp.com/', 'whatsapp'],
    ['android-app://com.whatsapp/', 'whatsapp'],
    ['https://x.com/', 'other'],
    ['https://notgoogle.example/', 'other'],
    ['', 'direct'],
  ])('from the page before, %s → %s', (referrer, source) => {
    expect(readerSource(referrer, '')).toBe(source)
  })

  it('trusts a link tagged with utm_source or fbclid over the page before', () => {
    expect(readerSource('', '?utm_source=whatsapp&utm_medium=share')).toBe('whatsapp')
    expect(readerSource('https://x.com/', '?utm_source=Facebook')).toBe('facebook')
    expect(readerSource('', '?fbclid=IwAR0abc')).toBe('facebook')
    expect(readerSource('https://www.google.com/', '?utm_source=newsletter')).toBe('google')
  })
})
