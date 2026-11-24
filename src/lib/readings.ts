import { inflateRawSync } from 'node:zlib'

import type { Payload } from 'payload'

import type { Reading } from '@/payload-types'

import { argentinaDay } from './blockStatus'

// Sources and their rules: docs/research/weather-and-dollar-sources.md and #49.
export const smnURL = 'https://ssl.smn.gob.ar/dpd/zipopendata.php'
export const dolarApiURL = 'https://dolarapi.com/v1/dolares'
// The credits' links, which the sources' terms ask for.
export const smnSite = 'https://www.smn.gob.ar/'
export const dolarApiSite = 'https://dolarapi.com'

const timeZone = 'America/Argentina/Buenos_Aires'
const hour = 60 * 60_000
const degrees = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })
// es-AR groups thousands with a dot: 1655 is "$1.655"; cents only when there are some.
const pesos = (n: number) =>
  `$${n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`
const clock = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const weekday = new Intl.DateTimeFormat('es-AR', { timeZone, weekday: 'short' })
const dayMonth = new Intl.DateTimeFormat('es-AR', { timeZone, day: '2-digit', month: '2-digit' })

const isRecent = (readAt: string | null | undefined, now: Date, limit: number) =>
  Boolean(readAt) && now.getTime() - new Date(readAt!).getTime() <= limit

/** What the weather widget shows, or null ("no disponible") when the last good reading is missing or over 1 hour old. */
export function weatherToShow(weather: Reading['weather'], now: Date) {
  if (!weather || !isRecent(weather.readAt, now, hour)) return null
  const temp = (t: number | null | undefined) => `${degrees.format(t!)}°`
  return {
    temperature: temp(weather.temperature),
    sky: weather.sky!,
    high: temp(weather.high),
    low: temp(weather.low),
  }
}

/**
 * What the dollar widget shows, or null when the last good reading is missing or over 1 day old. The oficial price
 * only moves on business days, so an oficial price from an earlier day means a weekend or holiday: "Cierre: vie 20/11".
 */
export function dollarToShow(dollar: Reading['dollar'], now: Date) {
  if (!dollar?.oficial || !dollar.blue || !isRecent(dollar.readAt, now, 24 * hour)) return null
  const oficialAt = new Date(dollar.oficial.priceAt!)
  const latest = new Date(Math.max(oficialAt.getTime(), new Date(dollar.blue.priceAt!).getTime()))
  const price = (p: { buy?: number | null; sell?: number | null }) => ({
    buy: pesos(p.buy!),
    sell: pesos(p.sell!),
  })
  return {
    oficial: price(dollar.oficial),
    blue: price(dollar.blue),
    when:
      argentinaDay(oficialAt) === argentinaDay(now)
        ? `Actualizado: ${clock.format(latest)}`
        : `Cierre: ${weekday.format(oficialAt).replace('.', '')} ${dayMonth.format(oficialAt)}`,
  }
}

async function download(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: 'no-store' })
  if (!res.ok) throw new Error(`${url} answered ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

/** SMN's open data comes as a zip with one deflated text file. */
function unzipOne(zip: Buffer) {
  const method = zip.readUInt16LE(8)
  const flags = zip.readUInt16LE(6)
  if (zip.readUInt32LE(0) !== 0x04034b50 || method !== 8 || flags & 0x08) {
    throw new Error('SMN sent a zip this code cannot read')
  }
  const start = 30 + zip.readUInt16LE(26) + zip.readUInt16LE(28)
  return inflateRawSync(zip.subarray(start, start + zip.readUInt32LE(18)))
}

const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n)

/**
 * Current temperature and sky from the hourly "estado del tiempo" (Latin-1, `;`-separated), and today's high and
 * low from today's 3-hour rows for the airport station in the 5-day forecast. The forecast's hours are Argentina
 * time: across the file the daily low falls at 06 Hs and the high at 15 Hs.
 */
async function readWeather(now: Date) {
  const [tiepre, pron5d] = await Promise.all([
    download(`${smnURL}?dato=tiepre`),
    download(`${smnURL}?dato=pron5d`),
  ])
  // shortcut: the observation's own date and time are not checked; check them if the station ever stops reporting.
  const station = new TextDecoder('latin1')
    .decode(unzipOne(tiepre))
    .split('\n')
    .map((line) => line.split(';').map((f) => f.trim()))
    .find((fields) => fields[0] === 'Santiago del Estero')
  const temperature = Number(station?.[5])
  const sky = station?.[3]

  const lines = unzipOne(pron5d).toString('utf8').split('\n')
  const today = argentinaDay(now).slice(8, 10)
  const temps: number[] = []
  for (const line of lines.slice(
    lines.findIndex((l) => l.trim() === 'SANTIAGO_DEL_ESTERO_AERO') + 1,
  )) {
    if (/^\s*[A-Z_]+\s*$/.test(line)) break // the next station
    // " 24/NOV/2026 15Hs.  20.0 ...": the day of the month is enough inside a 5-day file.
    const row = line.match(/^\s*(\d{2})\/[A-Z]{3}\/\d{4} \d{2}Hs\.\s+(-?\d+(?:\.\d+)?)/)
    if (row?.[1] === today) temps.push(Number(row[2]))
  }
  if (!sky || !finite(temperature) || temps.length === 0) {
    throw new Error('SMN files had no reading for Santiago del Estero today')
  }
  return { temperature, sky, high: Math.max(...temps), low: Math.min(...temps) }
}

async function readDollar() {
  const rates = JSON.parse((await download(dolarApiURL)).toString('utf8')) as unknown
  const rate = (casa: string) => {
    const r = Array.isArray(rates) ? rates.find((x) => x?.casa === casa) : undefined
    const priceAt = new Date(r?.fechaActualizacion)
    if (
      !finite(r?.compra) ||
      !finite(r?.venta) ||
      r.compra <= 0 ||
      r.venta <= 0 ||
      isNaN(priceAt.getTime())
    ) {
      throw new Error(`DolarApi had no ${casa} price`)
    }
    return { buy: r.compra as number, sell: r.venta as number, priceAt: priceAt.toISOString() }
  }
  return { oficial: rate('oficial'), blue: rate('blue') }
}

/**
 * Fetches SMN, then DolarApi, and saves each good reading with the time it was read. A source that fails keeps its
 * last good reading, and never stops the other.
 */
export async function refreshReadings(payload: Payload) {
  const now = new Date()
  const tryRead = async <T>(read: () => Promise<T>, message: string) => {
    try {
      return await read()
    } catch (error) {
      // shortcut: errors only reach the server log; report them to Sentry once that is set up (ADR 0013).
      payload.logger.error({ err: error }, message)
    }
  }
  const weather = await tryRead(() => readWeather(now), 'Could not read the weather from SMN')
  const dollar = await tryRead(readDollar, 'Could not read the dollar from DolarApi')
  const readAt = now.toISOString()
  if (weather || dollar) {
    await payload.updateGlobal({
      slug: 'readings',
      data: {
        ...(weather && { weather: { ...weather, readAt } }),
        ...(dollar && { dollar: { ...dollar, readAt } }),
      },
    })
  }
  return { weather: Boolean(weather), dollar: Boolean(dollar) }
}
