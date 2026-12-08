import { describe, expect, it } from 'vitest'

import { placeOf } from './readerCounts'

const place = (headers: Record<string, string>) => placeOf(new Headers(headers))

describe('placeOf: where a visit came from, by Cloudflare’s headers', () => {
  it('names the province in Argentina, with or without the AR- prefix', () => {
    expect(place({ 'cf-ipcountry': 'AR', 'cf-region-code': 'G' })).toBe('Santiago del Estero')
    expect(place({ 'cf-ipcountry': 'ar', 'cf-region-code': 'AR-T' })).toBe('Tucumán')
  })

  it('says AR when the province is unknown', () => {
    expect(place({ 'cf-ipcountry': 'AR', 'cf-region-code': 'AR-?' })).toBe('AR')
    expect(place({ 'cf-ipcountry': 'AR' })).toBe('AR')
  })

  it('gives another country its code, and XX when nothing is known', () => {
    expect(place({ 'cf-ipcountry': 'BR' })).toBe('BR')
    expect(place({ 'cf-ipcountry': 'XX' })).toBe('XX')
    expect(place({})).toBe('XX')
    expect(place({ 'cf-ipcountry': 'Argentina' })).toBe('XX')
  })
})
