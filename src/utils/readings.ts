import { inflateRawSync } from 'node:zlib'

import * as z from 'zod'

import { argentinaDay, dayMonth, timeZone } from './argentinaTime'

// Sources and their rules: docs/research/weather-and-dollar-sources.md and #49.
export const smnURL = 'https://ssl.smn.gob.ar/dpd/zipopendata.php'
export const dolarApiURL = 'https://dolarapi.com/v1/dolares'
// The credits' links, which the sources' terms ask for.
export const smnSite = 'https://www.smn.gob.ar/'
export const dolarApiSite = 'https://dolarapi.com'

/** What a good weather check saves in `widget_checks.data`. High and low are null when SMN's forecast had none. */
export type Weather = { temperature: number; sky: string; high: number | null; low: number | null }
type Price = { buy: number; sell: number; priceAt: string }
/** What a good dollar check saves in `widget_checks.data`. */
export type Dollar = { oficial: Price; blue: Price }
/** A good check: its numbers and when it was made. */
export type Check<T> = { data: T; checkedAt: Date }

const hour = 60 * 60_000
const degrees = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })
// es-AR groups thousands with a dot: 1655 is "$1.655"; cents only when there are some.
export const pesos = (n: number) =>
  `$${n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`
const clock = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const weekday = new Intl.DateTimeFormat('es-AR', { timeZone, weekday: 'short' })

const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n)
const isRecent = (readAt: Date | string | null | undefined, now: Date, limit: number) =>
  Boolean(readAt) && now.getTime() - new Date(readAt!).getTime() <= limit

/**
 * Whether a source works, for the start screen: down once its last good reading is over 1 hour old, which means
 * two refreshes in a row failed (ADR 0013). The time is that reading's, with the day if it was not today.
 */
export function serviceStatus(readAt: Date | string | null | undefined, now: Date) {
  const at = readAt ? new Date(readAt) : null
  const time =
    at &&
    (argentinaDay(at) === argentinaDay(now)
      ? clock.format(at)
      : `${dayMonth(at)} ${clock.format(at)}`)
  return { down: !isRecent(readAt, now, hour), time }
}

/**
 * What the weather widget shows, with the reading's time, or null ("no disponible") when the last good reading is
 * missing or over 1 hour old.
 */
export function weatherToShow(check: Check<Weather> | undefined, now: Date) {
  if (!check || !isRecent(check.checkedAt, now, hour)) return null
  const weather = check.data
  // High and low are null when SMN's forecast had no rows for today.
  const temp = (t: number | null | undefined) => (finite(t) ? `${degrees.format(t!)}°` : null)
  return {
    temperature: temp(weather.temperature)!,
    sky: weather.sky,
    high: temp(weather.high),
    low: temp(weather.low),
    time: clock.format(new Date(check.checkedAt)),
  }
}

/**
 * What the dollar widget shows, or null when the last good reading is missing or over 1 day old. The time is the
 * oficial price's: blue's is when DolarApi last read DolarHoy's page, not when the price moved (see the research doc).
 * The oficial price only moves on business days, so one from an earlier day means a weekend or holiday:
 * "Cierre: vie 20/11".
 */
export function dollarToShow(check: Check<Dollar> | undefined, now: Date) {
  if (!check || !isRecent(check.checkedAt, now, 24 * hour)) return null
  const dollar = check.data
  const oficialAt = new Date(dollar.oficial.priceAt)
  const price = (p: Price) => ({ buy: pesos(p.buy), sell: pesos(p.sell) })
  return {
    oficial: price(dollar.oficial),
    blue: price(dollar.blue),
    when:
      argentinaDay(oficialAt) === argentinaDay(now)
        ? `Actualizado: ${clock.format(oficialAt)}`
        : `Cierre: ${weekday.format(oficialAt).replace('.', '')} ${dayMonth(oficialAt)}`,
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

/**
 * Current temperature and sky from the hourly "estado del tiempo" (Latin-1, `;`-separated), and today's high and
 * low from today's 3-hour rows for the airport station in the 5-day forecast. The forecast's hours are Argentina
 * time: across the file the daily low falls at 06 Hs and the high at 15 Hs.
 */
export async function readWeather(now: Date): Promise<Weather> {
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
  if (!sky || !finite(temperature)) throw new Error('SMN had no reading for Santiago del Estero')
  // Without today's forecast rows the widget still shows the current weather, with no high and low.
  const some = temps.length > 0
  return {
    temperature,
    sky,
    high: some ? Math.max(...temps) : null,
    low: some ? Math.min(...temps) : null,
  }
}

// DolarApi's answer, an outside input: each house's prices and when they were set.
const dolarApiRate = z.looseObject({
  casa: z.string(),
  compra: z.number().positive(),
  venta: z.number().positive(),
  fechaActualizacion: z.string().refine((at) => !Number.isNaN(Date.parse(at))),
})

export async function readDollar(): Promise<Dollar> {
  const answer: unknown = JSON.parse((await download(dolarApiURL)).toString('utf8'))
  const rates = Array.isArray(answer) ? answer : []
  const rate = (casa: string) => {
    const found = dolarApiRate.safeParse(rates.find((x) => x?.casa === casa))
    if (!found.success) throw new Error(`DolarApi had no ${casa} price`)
    const { compra, venta, fechaActualizacion } = found.data
    return { buy: compra, sell: venta, priceAt: new Date(fechaActualizacion).toISOString() }
  }
  return { oficial: rate('oficial'), blue: rate('blue') }
}
