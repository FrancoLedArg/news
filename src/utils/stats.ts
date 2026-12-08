import { argentinaDay, dayMonth, oneDay, timeZone } from './blockStatus'
import type { Network, Source } from './readerCounts'

/**
 * The statistics page's pure rules (#112): periods, first weeks, publish slots and shares. Days are Argentina
 * `YYYY-MM-DD` strings. The reads that feed them come back in ticket 11 (#183), on src/utils/db/readerCounts.ts.
 */

/** The statistics page's address inside the admin. */
export const statsPath = '/estadisticas'

export type PeriodKind = 'semana' | 'mes' | 'ano'
export const periodKinds: Record<PeriodKind, string> = { semana: 'Semana', mes: 'Mes', ano: 'Año' }

export const sourceLabels: Record<Source, string> = {
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  google: 'Google',
  direct: 'Directo',
  other: 'Otros',
}
export const networkLabels: Record<Network, string> = {
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  copy: 'Copiar enlace',
  device: 'Compartir del teléfono',
}

const months =
  'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(
    ' ',
  )
const day = (d: string) => new Date(`${d}T00:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (d: string, n: number) => iso(new Date(day(d).getTime() + n * oneDay))
export const daysBetween = (a: string, b: string) =>
  Math.round((day(b).getTime() - day(a).getTime()) / oneDay)
// Noon, so the Argentina day never slips to its neighbour.
const noon = (d: string) => new Date(`${d}T12:00:00-03:00`)
/** "24/11" for an Argentina day string. */
export const dayAndMonth = (d: string) => dayMonth(noon(d))
const min = (a: string, b: string) => (a < b ? a : b)

/**
 * The period that holds `on`: a week from Monday to Sunday, a month or a year, counted up to today. It is compared
 * with the same number of days at the start of the period before, when that one was fully counted (`start` is the
 * first counted day). `back` and `next` are a day in the neighbouring periods, or null where stepping stops.
 */
export function period(kind: PeriodKind, on: string, today: string, start: string) {
  const d = day(min(on, today))
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth()
  let from: string, end: string, prevFrom: string
  if (kind === 'semana') {
    from = addDays(iso(d), -((d.getUTCDay() + 6) % 7))
    end = addDays(from, 6)
    prevFrom = addDays(from, -7)
  } else if (kind === 'mes') {
    from = iso(new Date(Date.UTC(y, m, 1)))
    end = iso(new Date(Date.UTC(y, m + 1, 0)))
    prevFrom = iso(new Date(Date.UTC(y, m - 1, 1)))
  } else {
    from = `${y}-01-01`
    end = `${y}-12-31`
    prevFrom = `${y - 1}-01-01`
  }
  const to = min(end, today)
  const prevEnd = addDays(from, -1)
  const prevTo = min(addDays(prevFrom, daysBetween(from, to)), prevEnd)
  const whole = to === end
  const prevMonth = months[day(prevFrom).getUTCMonth()]
  const label =
    kind === 'semana'
      ? `${dayAndMonth(from)} al ${dayAndMonth(end)}`
      : kind === 'mes'
        ? `${months[m][0].toUpperCase()}${months[m].slice(1)} ${y}`
        : String(y)
  const vs =
    kind === 'semana'
      ? whole
        ? 'la semana anterior'
        : 'los mismos días de la semana anterior'
      : kind === 'mes'
        ? whole
          ? prevMonth
          : from === to
            ? `el 1 de ${prevMonth}`
            : `el 1 al ${+prevTo.slice(8)} de ${prevMonth}`
        : whole
          ? String(y - 1)
          : `los mismos días de ${y - 1}`
  return {
    kind,
    from,
    to,
    end,
    label,
    vs,
    current: to === today,
    prev: prevFrom >= start ? { from: prevFrom, to: prevTo, end: prevEnd } : null,
    back: prevEnd >= start ? prevFrom : null,
    next: end < today ? addDays(end, 1) : null,
  }
}
export type Period = ReturnType<typeof period>

/** The page opens on the current month; in a month's first 7 days, on the month before. */
export const openingDay = (kind: PeriodKind, today: string) =>
  kind === 'mes' && +today.slice(8) <= 7 ? addDays(today, -7) : today

/** A post's first 7 days: the day it went up and the 6 after it, in Argentina time. */
export function firstWeek(publishedAt: Date | string) {
  const from = argentinaDay(new Date(publishedAt))
  return { from, to: addDays(from, 6) }
}

const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone, hour: 'numeric', hourCycle: 'h23' })
const weekdayOf = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' })
const hourSlots = [0, 6, 8, 10, 12, 14, 16, 18, 20, 24]
const weekdays = [
  ['Mon', 'Lun'],
  ['Tue', 'Mar'],
  ['Wed', 'Mié'],
  ['Thu', 'Jue'],
  ['Fri', 'Vie'],
  ['Sat', 'Sáb'],
  ['Sun', 'Dom'],
]
/** "Lun", "Mar"… for a moment, in Argentina time. */
export const weekdayLabel = (d: Date) => weekdays.find(([en]) => en === weekdayOf.format(d))![1]
/** The weekday of an Argentina day string. */
export const dayWeekday = (d: string) => weekdayLabel(noon(d))

/** Fewer posts than this in a slot is not enough to learn from. */
export const fewPosts = 5

/**
 * Average first-7-days visits by publish hour (2-hour slots, Argentina time) or weekday. A slot with fewer than 5
 * posts is `few`; the best slot is picked only among the others.
 */
export function publishSlots(
  posts: { publishedAt: Date | string; firstWeekVisits: number }[],
  by: 'hour' | 'weekday',
) {
  const slots =
    by === 'hour'
      ? hourSlots.slice(0, -1).map((a, i) => ({
          // The owner may publish at 2 a.m. (#171): midnight to 6 is its own slot.
          label: a === 0 ? '00–06' : `${a}–${hourSlots[i + 1]}`,
          has: (at: Date) => +hourOf.format(at) >= a && +hourOf.format(at) < hourSlots[i + 1],
        }))
      : weekdays.map(([en, label]) => ({ label, has: (at: Date) => weekdayOf.format(at) === en }))
  const rows = slots.map(({ label, has }) => {
    const inSlot = posts.filter((post) => has(new Date(post.publishedAt)))
    const average = inSlot.length
      ? inSlot.reduce((sum, post) => sum + post.firstWeekVisits, 0) / inSlot.length
      : 0
    return { label, posts: inSlot.length, average, few: inSlot.length < fewPosts, best: false }
  })
  const best = rows.filter((r) => !r.few).sort((a, b) => b.average - a.average)[0]
  if (best) best.best = true
  return rows
}

const total = (rows: { count: number }[]) => rows.reduce((s, r) => s + r.count, 0)
/** Whole percent of `all`; 0 when there is nothing to divide. */
export const percentOf = (all: number) => (n: number) => (all ? Math.round((100 * n) / all) : 0)
/** Every day from `from` to `to`, with the rows' total on each day (0 on days with no rows). */
export const countsByDay = (rows: { day?: string; count: number }[], from: string, to: string) =>
  Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => {
    const d = addDays(from, i)
    return { day: d, count: total(rows.filter((r) => r.day === d)) }
  })

/**
 * Desde dónde leen: the top 4 provinces, then "Otras provincias" (with Argentina, province unknown), "Fuera de
 * Argentina" (other country codes) and, when there are some, "Ubicación desconocida" (Cloudflare's `XX`, #171).
 */
export function placeShares(rows: { key?: string; count: number }[]) {
  const known = rows.filter((r) => r.key !== 'XX')
  const unknown = total(rows) - total(known)
  const pct = percentOf(total(rows))
  const abroad = known.filter((r) => /^[A-Z][A-Z0-9]$/.test(r.key!) && r.key !== 'AR')
  const argentina = known.filter((r) => !abroad.includes(r))
  const provinces = argentina.filter((r) => r.key !== 'AR').sort((a, b) => b.count - a.count)
  const top = provinces.slice(0, 4)
  return [
    ...top.map((r) => ({ label: r.key!, percent: pct(r.count), other: false })),
    {
      label: 'Otras provincias',
      percent: pct(total(argentina.filter((r) => !top.includes(r)))),
      other: true,
    },
    { label: 'Fuera de Argentina', percent: pct(total(abroad)), other: true },
    ...(unknown ? [{ label: 'Ubicación desconocida', percent: pct(unknown), other: true }] : []),
  ]
}

/** Each key's whole percent of the rows' total, in the keys' order. */
export const shareOf = <K extends string>(
  keys: readonly K[],
  rows: { key?: string; count: number }[],
) => {
  const percent = percentOf(total(rows))
  return keys.map((key) => ({ key, percent: percent(total(rows.filter((r) => r.key === key))) }))
}

/** The shown period in words, for the lines that compare with its average: "noviembre de 2026". */
export function periodName(p: Pick<Period, 'kind' | 'from' | 'end'>) {
  if (p.kind === 'semana') return `la semana del ${dayAndMonth(p.from)} al ${dayAndMonth(p.end)}`
  if (p.kind === 'ano') return p.from.slice(0, 4)
  return `${months[+p.from.slice(5, 7) - 1]} de ${p.from.slice(0, 4)}`
}

export const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format
export const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format
const clock = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
}).format
/** "Lun 9/11, 09:15" for a moment, in Argentina time. */
export const when = (at: Date | string) =>
  `${weekdayLabel(new Date(at))} ${dayMonth(new Date(at))}, ${clock(new Date(at))}`
/** "9/11/26" for a moment, in Argentina time. */
export const fullDay = new Intl.DateTimeFormat('es-AR', { timeZone, dateStyle: 'short' }).format
