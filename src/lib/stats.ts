import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import type { Category, Post } from '@/payload-types'

import { argentinaDay, dayMonth, oneDay, timeZone } from './blockStatus'
import {
  networks,
  postCounts,
  siteCounts,
  sources,
  type Network,
  type Source,
} from './readerCounts'

/**
 * The statistics page (#112): every number on it, worked out from the reader counts (#97) and the posts. Days are
 * Argentina `YYYY-MM-DD` strings.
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
export function firstWeek(publishedAt: string) {
  const from = argentinaDay(new Date(publishedAt))
  return { from, to: addDays(from, 6) }
}

const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone, hour: 'numeric', hourCycle: 'h23' })
const weekdayOf = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' })
const hourSlots = [6, 8, 10, 12, 14, 16, 18, 20, 24]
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
  posts: { publishedAt: string; firstWeekVisits: number }[],
  by: 'hour' | 'weekday',
) {
  // shortcut: posts put up between 00:00 and 06:00 are left out of the hour slots; add a slot if staff publish then.
  const slots =
    by === 'hour'
      ? hourSlots.slice(0, -1).map((a, i) => ({
          label: `${a}–${hourSlots[i + 1]}`,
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

// ===== Reading the counts =====

/** The first counted day, or null before anything was counted. */
async function countingStart(payload: Payload) {
  const { rows } = await payload.db.drizzle.execute(
    sql`select min(day) as day from reader_site_counts`,
  )
  return (rows[0]?.day as string | null) ?? null
}

// Argentina has no summer time: its days are always UTC−3.
const dayStart = (d: string) => new Date(`${d}T00:00:00-03:00`).toISOString()
const dayEnd = (d: string) => new Date(`${d}T23:59:59.999-03:00`).toISOString()

export type StatsPost = {
  id: number
  title: string
  slug: string
  publishedAt: string
  categories: string[]
  firstWeekVisits: number
  firstWeekShares: number
  done: boolean
}

const categoryNames = (cats: Post['categories']) =>
  (cats ?? []).flatMap((c) => (typeof c === 'object' ? [(c as Category).name] : []))

/** Posts that went up between two days, with their visits and shares in their first 7 days. */
async function postsWithFirstWeek(payload: Payload, from: string, to: string, today: string) {
  const { docs } = await payload.find({
    collection: 'posts',
    where: { publishedAt: { greater_than_equal: dayStart(from), less_than_equal: dayEnd(to) } },
    select: { title: true, slug: true, publishedAt: true, categories: true },
    sort: 'publishedAt',
    pagination: false,
    depth: 1,
  })
  const range = { from, to: min(addDays(to, 6), today) }
  const [visits, shares] = await Promise.all([
    postCounts(payload, { kind: 'source', ...range }, ['post', 'day']),
    postCounts(payload, { kind: 'share', ...range }, ['post', 'day']),
  ])
  // Per post and day, so a year of posts doesn't scan every row once per post.
  const byPostDay = (rows: typeof visits) =>
    new Map(rows.map((r) => [`${r.post} ${r.day}`, r.count]))
  const visitsOn = byPostDay(visits)
  const sharesOn = byPostDay(shares)
  return docs.map((doc): StatsPost => {
    const week = firstWeek(doc.publishedAt as string)
    const inWeek = (counts: Map<string, number>) =>
      Array.from(
        { length: 7 },
        (_, i) => counts.get(`${doc.id} ${addDays(week.from, i)}`) ?? 0,
      ).reduce((a, b) => a + b, 0)
    return {
      id: doc.id,
      title: doc.title,
      slug: doc.slug ?? '',
      publishedAt: doc.publishedAt as string,
      categories: categoryNames(doc.categories),
      firstWeekVisits: inWeek(visitsOn),
      firstWeekShares: inWeek(sharesOn),
      done: week.to < today,
    }
  })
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
const average = (posts: StatsPost[]) =>
  posts.length ? total(posts.map((post) => ({ count: post.firstWeekVisits }))) / posts.length : 0
const between = (d: string | undefined, r: { from: string; to: string }) =>
  !!d && d >= r.from && d <= r.to
const shareOf = <K extends string>(keys: readonly K[], rows: { key?: string; count: number }[]) => {
  const percent = percentOf(total(rows))
  return keys.map((key) => ({ key, percent: percent(total(rows.filter((r) => r.key === key))) }))
}

/** Everything the statistics page shows for one period. */
export async function readStats(
  payload: Payload,
  kind: PeriodKind,
  on: string | undefined,
  now: Date,
) {
  const today = argentinaDay(now)
  const start = (await countingStart(payload)) ?? today
  const shown = period(kind, on ?? openingDay(kind, today), today, start)
  const first = shown.prev?.from ?? shown.from
  const [siteSource, shareRows, places, posts, readOn] = await Promise.all([
    siteCounts(payload, { kind: 'source', from: first, to: shown.to }, ['day', 'key']),
    postCounts(payload, { kind: 'share', from: first, to: shown.to }, ['day', 'key']),
    siteCounts(payload, { kind: 'place', from: shown.from, to: shown.to }, ['key']),
    postsWithFirstWeek(payload, first, shown.to, today),
    postCounts(payload, { kind: 'source', from: shown.from, to: shown.to }, ['post', 'key']),
  ])

  const shownRange = { from: shown.from, to: shown.to }
  const inPeriod = <T extends { day?: string }>(
    rows: T[],
    r: { from: string; to: string } | null,
  ) => (r ? rows.filter((row) => between(row.day, r)) : [])
  const thisPosts = posts.filter((post) =>
    between(argentinaDay(new Date(post.publishedAt)), shownRange),
  )
  const prevPosts = shown.prev
    ? posts.filter((post) => between(argentinaDay(new Date(post.publishedAt)), shown.prev!))
    : []
  const done = thisPosts.filter((post) => post.done)
  const prevDone = prevPosts.filter((post) => post.done)

  // Visits per day (per 7 days for Año), and the period before on the same slots.
  const line =
    kind === 'ano'
      ? Array.from({ length: Math.ceil((daysBetween(shown.from, shown.to) + 1) / 7) }, (_, i) => {
          const from = addDays(shown.from, 7 * i)
          const to = min(addDays(from, 6), shown.to)
          return {
            day: from,
            count: total(inPeriod(siteSource, { from, to })),
            partial: to === today,
          }
        })
      : countsByDay(siteSource, shown.from, shown.to).map((r) => ({
          ...r,
          partial: r.day === today,
        }))
  const ghost =
    shown.prev && kind !== 'ano' ? countsByDay(siteSource, shown.prev.from, shown.prev.end) : []

  const nowSources = shareOf(sources, inPeriod(siteSource, shownRange))
  const prevSources = shown.prev ? shareOf(sources, inPeriod(siteSource, shown.prev)) : null

  // Posts from before the period that are still read in it, with how much of that comes from Google.
  const readBefore = new Map<number, { visits: number; google: number }>()
  const thisIds = new Set(thisPosts.map((post) => post.id))
  for (const r of readOn) {
    if (thisIds.has(r.post!)) continue
    const row = readBefore.get(r.post!) ?? { visits: 0, google: 0 }
    row.visits += r.count
    if (r.key === 'google') row.google += r.count
    readBefore.set(r.post!, row)
  }
  const topOld = [...readBefore].sort((a, b) => b[1].visits - a[1].visits)
  const { docs: oldDocs } = topOld.length
    ? await payload.find({
        collection: 'posts',
        where: {
          id: { in: topOld.slice(0, 20).map(([id]) => id) },
          publishedAt: { less_than: dayStart(shown.from) },
        },
        select: { title: true, publishedAt: true },
        pagination: false,
        depth: 0,
      })
    : { docs: [] }
  const stillRead = topOld
    .flatMap(([id, r]) => {
      const doc = oldDocs.find((d) => d.id === id)
      return doc ? [{ id, title: doc.title, publishedAt: doc.publishedAt as string, ...r }] : []
    })
    .slice(0, 5)

  const byCategory = [...new Set(done.flatMap((post) => post.categories))]
    .map((name) => {
      const inCategory = done.filter((post) => post.categories.includes(name))
      const visits = total(inCategory.map((post) => ({ count: post.firstWeekVisits })))
      return {
        name,
        posts: inCategory.length,
        visits,
        average: average(inCategory),
        sharesPer100: visits
          ? (100 * total(inCategory.map((post) => ({ count: post.firstWeekShares })))) / visits
          : 0,
      }
    })
    .sort((a, b) => b.average - a.average)

  const visits = total(inPeriod(siteSource, shownRange))
  const shares = total(inPeriod(shareRows, shownRange))
  return {
    period: shown,
    visits,
    prevVisits: shown.prev ? total(inPeriod(siteSource, shown.prev)) : null,
    shares,
    prevShares: shown.prev ? total(inPeriod(shareRows, shown.prev)) : null,
    published: thisPosts.length,
    prevPublished: shown.prev ? prevPosts.length : null,
    averageFirstWeek: done.length ? average(done) : null,
    prevAverageFirstWeek: shown.prev && prevDone.length ? average(prevDone) : null,
    line,
    ghost,
    counting: thisPosts.length - done.length,
    best: [...done].sort((a, b) => b.firstWeekVisits - a.firstWeekVisits).slice(0, 5),
    worst: [...done].sort((a, b) => a.firstWeekVisits - b.firstWeekVisits).slice(0, 5),
    mostShared: done
      .filter((post) => post.firstWeekVisits > 1000)
      .sort((a, b) => b.firstWeekShares / b.firstWeekVisits - a.firstWeekShares / a.firstWeekVisits)
      .slice(0, 5),
    stillRead,
    averageAll: average(done),
    byCategory,
    byHour: publishSlots(done, 'hour'),
    byWeekday: publishSlots(done, 'weekday'),
    sources: nowSources.map((s, i) => ({
      ...s,
      label: sourceLabels[s.key],
      change: prevSources ? s.percent - prevSources[i].percent : null,
    })),
    places: placeShares(places),
    networks: shareOf(networks, inPeriod(shareRows, shownRange)).map((s) => ({
      ...s,
      label: networkLabels[s.key],
    })),
  }
}
export type Stats = Awaited<ReturnType<typeof readStats>>

/**
 * Desde dónde leen: the top 4 provinces, then "Otras provincias" (with Argentina, province unknown) and "Fuera de
 * Argentina" (other country codes). Cloudflare's `XX` (nowhere known) is left out of the shares.
 */
export function placeShares(rows: { key?: string; count: number }[]) {
  const known = rows.filter((r) => r.key !== 'XX')
  const pct = percentOf(total(known))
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
  ]
}

/** One post's numbers since it went up (Una nota), or null when there is no such published post. */
export async function readPostStats(payload: Payload, id: number, now: Date) {
  const today = argentinaDay(now)
  const post = await payload
    .findByID({ collection: 'posts', id, depth: 1, disableErrors: true })
    .catch(() => null)
  if (!post?.publishedAt) return null
  const week = firstWeek(post.publishedAt)
  const range = { from: week.from, to: today, post: id }
  const [visitRows, shareRows, recent] = await Promise.all([
    postCounts(payload, { kind: 'source', ...range }, ['day', 'key']),
    postCounts(payload, { kind: 'share', ...range }, ['key']),
    // "The average": posts that went up in the 30 days before this one and already had their 7 days.
    postsWithFirstWeek(payload, addDays(week.from, -30), addDays(week.from, -1), today),
  ])
  const visits = total(visitRows)
  const shares = total(shareRows)
  const done = week.to < today
  const lineFrom = daysBetween(week.from, today) > 29 ? addDays(today, -29) : week.from
  const others = recent.filter((post) => post.done)
  return {
    id,
    title: post.title,
    slug: post.slug ?? '',
    live: post._status === 'published',
    publishedAt: post.publishedAt,
    categories: categoryNames(post.categories),
    visits,
    firstWeekVisits: done ? total(visitRows.filter((r) => between(r.day, week))) : null,
    averageFirstWeek: others.length ? average(others) : null,
    shares,
    sharesPer100: visits ? (100 * shares) / visits : 0,
    olderThan30: lineFrom !== week.from,
    line: countsByDay(visitRows, lineFrom, today).map((r) => ({ ...r, partial: r.day === today })),
    sources: shareOf(sources, visitRows).map((s) => ({ ...s, label: sourceLabels[s.key] })),
    networks: shareOf(networks, shareRows).map((s) => ({ ...s, label: networkLabels[s.key] })),
  }
}
export type PostStats = NonNullable<Awaited<ReturnType<typeof readPostStats>>>
