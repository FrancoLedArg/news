import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  addWidgetCheck,
  checkWidgets,
  lastGoodReadings,
  widgetHealth,
} from '@/utils/db/widgetChecks'
import { dolarApiURL, smnURL } from '@/utils/readings'

import { emptyDatabase } from '../../../tests/helpers/db'

// Saved real answers from 24/11/2026 at 18:42 in Argentina; tests never touch the real network.
const fixtures = path.resolve(import.meta.dirname, '../../../tests/fixtures/readings')
const now = new Date('2026-11-24T21:42:00Z')
let samples: Record<'tiepre' | 'pron5d' | 'dolares', Buffer>

type Source = 'smn' | 'dolarapi'
/** Serves the saved samples; `down` sources fail like a machine with no internet. */
function network({ down = [], dolares }: { down?: Source[]; dolares?: string } = {}) {
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = String(input)
    const source: Source = url.startsWith(smnURL) ? 'smn' : 'dolarapi'
    if (down.includes(source) || !(url.startsWith(smnURL) || url.startsWith(dolarApiURL))) {
      throw new TypeError('fetch failed')
    }
    if (source === 'dolarapi') return new Response(dolares ?? new Uint8Array(samples.dolares))
    return new Response(
      new Uint8Array(url.includes('dato=tiepre') ? samples.tiepre : samples.pron5d),
    )
  })
}

const goodWeather = {
  data: {
    temperature: 22.8,
    sky: 'Nublado con tormenta sin precipitación',
    high: 25.7, // the 8 rows for 24/NOV go from 19.5 to 25.7
    low: 19.5,
  },
  checkedAt: now,
}
const goodDollar = {
  data: {
    oficial: { buy: 1565, sell: 1615, priceAt: '2026-11-24T18:00:00.000Z' },
    blue: { buy: 1680, sell: 1700, priceAt: '2026-11-24T21:02:00.000Z' },
  },
  checkedAt: now,
}

describe('Widget checks (the timer’s weather and dollar, ADR 0013)', () => {
  beforeAll(async () => {
    samples = {
      tiepre: await readFile(path.join(fixtures, 'tiepre.zip')),
      pron5d: await readFile(path.join(fixtures, 'pron5d.zip')),
      dolares: await readFile(path.join(fixtures, 'dolares.json')),
    }
  })
  beforeEach(async () => {
    await emptyDatabase()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('has no reading before the first check', async () => {
    expect(await lastGoodReadings()).toEqual({ weather: undefined, dollar: undefined })
  })

  it('saves the weather for Santiago del Estero and the dollar, each with the time of the check', async () => {
    network()
    expect(await checkWidgets(now)).toEqual({ weather: true, dollar: true })
    expect(await lastGoodReadings()).toEqual({ weather: goodWeather, dollar: goodDollar })
  })

  it('saves the weather without high and low when the forecast has no rows for that day', async () => {
    network()
    const later = new Date('2026-12-10T21:42:00Z') // past the last day in the saved forecast
    await checkWidgets(later)
    const { weather } = await lastGoodReadings()
    expect(weather).toEqual({
      data: { ...goodWeather.data, high: null, low: null },
      checkedAt: later,
    })
  })

  it('keeps showing the last good weather when SMN is down, and still checks the dollar', async () => {
    network()
    await checkWidgets(now)
    const later = new Date(now.getTime() + 30 * 60_000)
    network({ down: ['smn'] })
    expect(await checkWidgets(later)).toEqual({ weather: false, dollar: true })
    const readings = await lastGoodReadings()
    expect(readings.weather).toEqual(goodWeather)
    expect(readings.dollar?.checkedAt).toEqual(later)
  })

  it('never takes an empty or broken answer as good', async () => {
    network()
    await checkWidgets(now)
    for (const dolares of [
      '[]',
      '<html>Mantenimiento</html>',
      '[{"casa":"oficial","compra":null}]',
    ]) {
      network({ dolares })
      const later = new Date(now.getTime() + 60_000)
      expect((await checkWidgets(later)).dollar).toBe(false)
      expect((await lastGoodReadings()).dollar).toEqual(goodDollar)
    }
  })

  it('tells the admin each source’s last good reading, and "Caído" once it is over 1 hour old', async () => {
    expect(await widgetHealth(now)).toEqual({
      weather: { reading: undefined, down: true, time: null },
      dollar: { reading: undefined, down: true, time: null },
    })

    network()
    const before = new Date(now.getTime() - 61 * 60_000)
    await checkWidgets(before)
    const later = new Date(now.getTime() - 30 * 60_000)
    await addWidgetCheck({ widget: 'weather', checkedAt: later, ok: false, error: 'fetch failed' })
    await addWidgetCheck({ widget: 'dollar', checkedAt: later, ok: true, data: goodDollar.data })

    expect(await widgetHealth(now)).toEqual({
      weather: { reading: { ...goodWeather, checkedAt: before }, down: true, time: '17:41' },
      dollar: { reading: { ...goodDollar, checkedAt: later }, down: false, time: '18:12' },
    })
  })
})
