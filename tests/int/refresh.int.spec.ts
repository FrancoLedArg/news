import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/(frontend)/internal/refresh/route'
import { dolarApiURL, smnURL } from '@/lib/readings'
import type { Reading } from '@/payload-types'

import { restoreReadings } from '../helpers/readings'

// Saved real responses from 24/11/2026 at 18:42 in Argentina; tests never touch the real network.
const fixtures = path.resolve(import.meta.dirname, '../fixtures/readings')
const now = new Date('2026-11-24T21:42:00Z')
const secret = 'secreto-de-prueba'

let payload: Payload
let before: Reading
let samples: Record<'tiepre' | 'pron5d' | 'dolares', Buffer>

type Source = 'smn' | 'dolarapi'
/** Serves the saved samples; `down` sources fail like a machine with no internet. */
function network({ down = [], dolares }: { down?: Source[]; dolares?: string } = {}) {
  const fetch = vi.fn(async (input: string | URL | Request) => {
    const url = String(input)
    const source: Source = url.startsWith(smnURL) ? 'smn' : 'dolarapi'
    if (down.includes(source) || !(url.startsWith(smnURL) || url.startsWith(dolarApiURL))) {
      throw new TypeError('fetch failed')
    }
    if (source === 'dolarapi') return new Response(dolares ?? samples.dolares)
    return new Response(
      new Uint8Array(url.includes('dato=tiepre') ? samples.tiepre : samples.pron5d),
    )
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const refresh = (authorization?: string) =>
  POST(
    new Request('http://localhost:3000/internal/refresh', {
      method: 'POST',
      headers: authorization ? { authorization } : {},
    }),
  )
const readings = () => payload.findGlobal({ slug: 'readings' })
const clear = () =>
  payload.updateGlobal({
    slug: 'readings',
    data: { weather: { readAt: null, temperature: null }, dollar: { readAt: null } },
  })

const goodWeather = {
  temperature: 22.8,
  sky: 'Nublado con tormenta sin precipitación',
  high: 25.7, // the 00 Hs row; the 8 rows for 24/NOV go from 19.5 to 25.7
  low: 19.5,
  readAt: now.toISOString(),
}
const goodDollar = {
  oficial: { buy: 1565, sell: 1615, priceAt: '2026-11-24T18:00:00.000Z' },
  blue: { buy: 1680, sell: 1700, priceAt: '2026-11-24T21:02:00.000Z' },
  readAt: now.toISOString(),
}

describe('The refresh address', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    before = await readings()
    samples = {
      tiepre: await readFile(path.join(fixtures, 'tiepre.zip')),
      pron5d: await readFile(path.join(fixtures, 'pron5d.zip')),
      dolares: await readFile(path.join(fixtures, 'dolares.json')),
    }
  })
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now })
    vi.stubEnv('REFRESH_SECRET', secret)
    // As inside Next.js, so the address tries to refresh the site.
    vi.stubEnv('NEXT_RUNTIME', 'nodejs')
    await clear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  afterAll(() => restoreReadings(payload, before))

  it('refuses a call without the secret, or with a wrong one, and changes nothing', async () => {
    const fetch = network()
    const empty = await readings()
    for (const authorization of [undefined, 'Bearer otro', `Bearer ${secret}x`, secret]) {
      expect((await refresh(authorization)).status).toBe(401)
    }
    expect(fetch).not.toHaveBeenCalled()
    expect(await readings()).toEqual(empty)
  })

  it('refuses every call when the app has no secret set', async () => {
    vi.stubEnv('REFRESH_SECRET', '')
    network()
    expect((await refresh('Bearer ')).status).toBe(401)
  })

  it('saves the weather for Santiago del Estero and the dollar, each with the time it was read', async () => {
    network()
    expect((await refresh(`Bearer ${secret}`)).status).toBe(200)
    const saved = await readings()
    expect(saved.weather).toEqual(goodWeather)
    expect(saved.dollar).toEqual(goodDollar)
  })

  it('saves the current weather without high and low when the forecast has no rows for today', async () => {
    network()
    await refresh(`Bearer ${secret}`)
    const later = new Date('2026-12-10T21:42:00Z') // past the last day in the saved forecast
    vi.setSystemTime(later)
    expect((await refresh(`Bearer ${secret}`)).status).toBe(200)
    expect((await readings()).weather).toEqual({
      ...goodWeather,
      high: null,
      low: null,
      readAt: later.toISOString(),
    })
  })

  it('keeps the last good weather when SMN is down, and still saves the dollar and refreshes the site', async () => {
    network()
    await refresh(`Bearer ${secret}`)
    vi.setSystemTime(new Date(now.getTime() + 30 * 60_000))
    const error = vi.spyOn(payload.logger, 'error')
    network({ down: ['smn'] })

    expect((await refresh(`Bearer ${secret}`)).status).toBe(200)
    const saved = await readings()
    expect(saved.weather).toEqual(goodWeather)
    expect(saved.dollar?.readAt).toBe(new Date(now.getTime() + 30 * 60_000).toISOString())
    const messages = error.mock.calls.map((call) => call[1])
    expect(messages).toContain('Could not read the weather from SMN')
    // Outside Next.js the refresh can only fail; that it was tried is what matters here.
    expect(messages).toContain('Could not refresh the cached public pages')
  })

  it('with both sources down, keeps every last value and still refreshes the site', async () => {
    network()
    await refresh(`Bearer ${secret}`)
    const error = vi.spyOn(payload.logger, 'error')
    network({ down: ['smn', 'dolarapi'] })

    expect((await refresh(`Bearer ${secret}`)).status).toBe(200)
    const saved = await readings()
    expect(saved.weather).toEqual(goodWeather)
    expect(saved.dollar).toEqual(goodDollar)
    expect(error.mock.calls.map((call) => call[1])).toContain(
      'Could not refresh the cached public pages',
    )
  })

  it('never saves an empty or broken answer', async () => {
    network()
    await refresh(`Bearer ${secret}`)
    for (const dolares of [
      '[]',
      '<html>Mantenimiento</html>',
      '[{"casa":"oficial","compra":null}]',
    ]) {
      network({ dolares })
      expect((await refresh(`Bearer ${secret}`)).status).toBe(200)
      expect((await readings()).dollar).toEqual(goodDollar)
    }
  })
})
