import { sql, type SQL } from 'drizzle-orm'

import { db } from '@/lib/db'
import { livePostsByIds, postsForStats } from '@/utils/db/posts'
import { addDays, argentinaDay, daysBetween, oneDay } from '@/utils/argentinaTime'
import {
  networks,
  sources,
  type Network,
  type PostKind,
  type SiteKind,
  type Source,
} from '@/utils/readerCounts'
import {
  countsByDay,
  firstWeek,
  networkLabels,
  openingDay,
  percentOf,
  period,
  placeShares,
  publishSlots,
  shareOf,
  sourceLabels,
  type PeriodKind,
} from '@/utils/stats'

/**
 * Reader statistics (ADR 0010): running totals per Argentina day in `reader_site_counts` and `reader_post_counts`.
 * These writes skip `refreshSite()`: Más leídas follows the 30-minute timer (ADR 0013), and a refresh per visit would
 * throw the cache away.
 */

function addSiteCount(day: string, kind: SiteKind, key: string) {
  return db.execute(sql`
    insert into reader_site_counts (day, kind, key, count) values (${day}, ${kind}, ${key}, 1)
    on conflict (day, kind, key) do update set count = reader_site_counts.count + 1, updated_at = now()`)
}

// A post id that doesn't exist adds nothing.
function addPostCount(day: string, post: number, kind: PostKind, key: string) {
  return db.execute(sql`
    insert into reader_post_counts (day, post_id, kind, key, count)
    select ${day}, ${post}, ${kind}, ${key}, 1 where exists (select 1 from posts where id = ${post})
    on conflict (day, post_id, kind, key) do update set count = reader_post_counts.count + 1, updated_at = now()`)
}

/** One counted visit, on the day of `now` in Argentina. */
export async function addVisit(
  visit: { post?: number; source: Source; device: 'phone' | 'computer'; place: string },
  now = new Date(),
) {
  const day = argentinaDay(now)
  await Promise.all([
    addSiteCount(day, 'source', visit.source),
    addSiteCount(day, 'device', visit.device),
    addSiteCount(day, 'place', visit.place),
    visit.post && addPostCount(day, visit.post, 'source', visit.source),
  ])
}

/** One click on a post's share button. */
export async function addShare(post: number, network: Network, now = new Date()) {
  await addPostCount(argentinaDay(now), post, 'share', network)
}

type Row = { day?: string; post?: number; key?: string; count: number }
const column = { day: 'day::text as day', post: 'post_id as post', key: 'key' } as const

async function sumRows(
  table: 'reader_site_counts' | 'reader_post_counts',
  where: SQL,
  by: ('day' | 'post' | 'key')[],
): Promise<Row[]> {
  const select = by.map((name) => column[name]).join(', ')
  const groups = by.map((name) => (name === 'post' ? 'post_id' : name)).join(', ')
  const { rows } = await db.execute(sql`
    select ${sql.raw(select ? `${select},` : '')} coalesce(sum(count), 0)::int as count
    from ${sql.raw(table)} where ${where}
    ${sql.raw(groups ? `group by ${groups} order by ${groups}` : '')}`)
  return rows as Row[]
}

/**
 * Site-wide totals between two Argentina days (`YYYY-MM-DD`, both included), grouped by day and/or key. No
 * grouping gives one row with the total.
 */
export function siteCounts(
  { kind, from, to }: { kind: SiteKind; from: string; to: string },
  by: ('day' | 'key')[],
) {
  return sumRows('reader_site_counts', sql`kind = ${kind} and day between ${from} and ${to}`, by)
}

/** Per-post totals, like `siteCounts`; `post` limits them to one post. */
export function postCounts(
  { kind, from, to, post }: { kind: PostKind; from: string; to: string; post?: number },
  by: ('day' | 'post' | 'key')[],
) {
  const onePost = post === undefined ? sql`` : sql` and post_id = ${post}`
  return sumRows(
    'reader_post_counts',
    sql`kind = ${kind} and day between ${from} and ${to}${onePost}`,
    by,
  )
}

/**
 * Posts by visits in the last 7 days (the day of `now` and the 6 before, Argentina time), most read first, posts
 * in the Papelera left out.
 */
export async function mostRead(now: Date) {
  const from = argentinaDay(new Date(now.getTime() - 6 * oneDay))
  const rows = await sumRows(
    'reader_post_counts',
    sql`kind = 'source' and day between ${from} and ${argentinaDay(now)}
      and post_id in (select id from posts where published and deleted_at is null)`,
    ['post'],
  )
  return rows
    .map(({ post, count }) => ({ post: post!, count }))
    .sort((a, b) => b.count - a.count || a.post - b.post)
}

/**
 * Más leídas (#93): the live posts most read in the last 7 days, most read first, each with its main category's
 * name (null without one) and its first publish time.
 */
export async function mostReadPosts(now: Date, limit = 5) {
  const ranked = await mostRead(now)
  return livePostsByIds(ranked.slice(0, limit).map((r) => r.post))
}

/** The first counted day, or null before anything was counted. */
async function countingStart() {
  const { rows } = await db.execute(sql`select min(day)::text as day from reader_site_counts`)
  return (rows[0]?.day as string | null) ?? null
}

/** The start screen's readers column (#104): today's numbers and the last 14 days, by Argentina day. */
export async function readersToday(now: Date) {
  const today = argentinaDay(now)
  const from = addDays(today, -13)
  const span = { from: today, to: today }
  const [perDay, shares, bySource, byPlace] = await Promise.all([
    siteCounts({ kind: 'source', from, to: today }, ['day']),
    postCounts({ kind: 'share', ...span }, []),
    siteCounts({ kind: 'source', ...span }, ['key']),
    siteCounts({ kind: 'place', ...span }, ['key']),
  ])
  const days = countsByDay(perDay, from, today)
  const visits = days[13].count
  const pct = percentOf(visits)
  return {
    visits,
    shares: shares[0].count,
    days,
    sources: sources.map((key) => ({
      label: sourceLabels[key],
      other: key === 'other',
      percent: pct(bySource.find((r) => r.key === key)?.count ?? 0),
    })),
    places: placeShares(byPlace),
  }
}

const min = (a: string, b: string) => (a < b ? a : b)
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)
const total = (rows: { count: number }[]) => sum(rows.map((r) => r.count))
const between = (d: string | undefined, r: { from: string; to: string }) =>
  !!d && d >= r.from && d <= r.to
const average = (posts: { firstWeekVisits: number }[]) =>
  posts.length ? sum(posts.map((post) => post.firstWeekVisits)) / posts.length : 0

/**
 * Posts that went up between two days, with their visits and shares in their first 7 days. `done`: those 7 days are
 * over and were all counted; `old`: they began before counting did (`start`), so their numbers are partial (#112).
 */
async function postsWithFirstWeek(from: string, to: string, today: string, start: string) {
  const range = { from, to: min(addDays(to, 6), today) }
  const [rows, visits, shares] = await Promise.all([
    postsForStats({ from, to }),
    postCounts({ kind: 'source', ...range }, ['post', 'day']),
    postCounts({ kind: 'share', ...range }, ['post', 'day']),
  ])
  // Per post and day, so a year of posts doesn't scan every row once per post.
  const byPostDay = (counts: typeof visits) =>
    new Map(counts.map((r) => [`${r.post} ${r.day}`, r.count]))
  const visitsOn = byPostDay(visits)
  const sharesOn = byPostDay(shares)
  return rows.map((post) => {
    const week = firstWeek(post.publishedAt)
    const inWeek = (counts: Map<string, number>) =>
      sum(
        Array.from({ length: 7 }, (_, i) => counts.get(`${post.id} ${addDays(week.from, i)}`) ?? 0),
      )
    return {
      ...post,
      title: post.title ?? '',
      firstWeekVisits: inWeek(visitsOn),
      firstWeekShares: inWeek(sharesOn),
      done: week.to < today && week.from >= start,
      old: week.from < start,
    }
  })
}

/** Everything the statistics page (#112) shows for one period: `kind`, holding the day `on` (default: the opening one). */
export async function readStats(kind: PeriodKind, on: string | undefined, now: Date) {
  const today = argentinaDay(now)
  const start = (await countingStart()) ?? today
  const shown = period(kind, on ?? openingDay(kind, today), today, start)
  const first = shown.prev?.from ?? shown.from
  const [siteSource, shareRows, places, posts, readOn] = await Promise.all([
    siteCounts({ kind: 'source', from: first, to: shown.to }, ['day', 'key']),
    postCounts({ kind: 'share', from: first, to: shown.to }, ['day', 'key']),
    siteCounts({ kind: 'place', from: shown.from, to: shown.to }, ['key']),
    postsWithFirstWeek(first, shown.to, today, start),
    postCounts({ kind: 'source', from: shown.from, to: shown.to }, ['post', 'key']),
  ])

  const shownRange = { from: shown.from, to: shown.to }
  const inPeriod = <T extends { day?: string }>(
    rows: T[],
    r: { from: string; to: string } | null,
  ) => (r ? rows.filter((row) => between(row.day, r)) : [])
  const wentUp = (post: { publishedAt: Date }, r: { from: string; to: string }) =>
    between(argentinaDay(post.publishedAt), r)
  const thisPosts = posts.filter((post) => wentUp(post, shownRange))
  const prevPosts = shown.prev ? posts.filter((post) => wentUp(post, shown.prev!)) : []
  const done = thisPosts.filter((post) => post.done)
  const prevDone = prevPosts.filter((post) => post.done)

  // Visits per day (per 7 days for Año), and the period before on the same slots.
  const line =
    kind === 'year'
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
    shown.prev && kind !== 'year' ? countsByDay(siteSource, shown.prev.from, shown.prev.end) : []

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
  const topOld = [...readBefore].sort((a, b) => b[1].visits - a[1].visits).slice(0, 20)
  const oldPosts = topOld.length ? await postsForStats({ ids: topOld.map(([id]) => id) }) : []
  const stillRead = topOld
    .flatMap(([id, r]) => {
      const post = oldPosts.find((p) => p.id === id && argentinaDay(p.publishedAt) < shown.from)
      return post ? [{ id, title: post.title ?? '', publishedAt: post.publishedAt, ...r }] : []
    })
    .slice(0, 5)

  const byCategory = [...new Set(done.flatMap((post) => post.categories))]
    .map((name) => {
      const inCategory = done.filter((post) => post.categories.includes(name))
      const visits = sum(inCategory.map((post) => post.firstWeekVisits))
      return {
        name,
        posts: inCategory.length,
        visits,
        average: average(inCategory),
        sharesPer100: visits
          ? (100 * sum(inCategory.map((post) => post.firstWeekShares))) / visits
          : 0,
      }
    })
    .sort((a, b) => b.average - a.average)

  return {
    period: shown,
    visits: total(inPeriod(siteSource, shownRange)),
    prevVisits: shown.prev ? total(inPeriod(siteSource, shown.prev)) : null,
    shares: total(inPeriod(shareRows, shownRange)),
    prevShares: shown.prev ? total(inPeriod(shareRows, shown.prev)) : null,
    published: thisPosts.length,
    prevPublished: shown.prev ? prevPosts.length : null,
    averageFirstWeek: done.length ? average(done) : null,
    prevAverageFirstWeek: shown.prev && prevDone.length ? average(prevDone) : null,
    line,
    ghost,
    counting: thisPosts.filter((post) => !post.done && !post.old).length,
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
      other: s.key === 'other',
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
 * One post's numbers since it went up (Una nota), or null when it never went up. Its first 7 days are compared with
 * those of the posts that went up in the 30 days before it (#171: "vs las notas del mes anterior").
 */
export async function readPostStats(id: number, now: Date) {
  const today = argentinaDay(now)
  const [post] = await postsForStats({ ids: [id] })
  if (!post) return null
  const week = firstWeek(post.publishedAt)
  const range = { from: week.from, to: today, post: id }
  const start = (await countingStart()) ?? today
  const [visitRows, shareRows, recent] = await Promise.all([
    postCounts({ kind: 'source', ...range }, ['day', 'key']),
    postCounts({ kind: 'share', ...range }, ['key']),
    postsWithFirstWeek(addDays(week.from, -30), addDays(week.from, -1), today, start),
  ])
  // Its first week began before counting did: no number to compare (#112 "antes de que contáramos").
  const old = week.from < start
  const visits = total(visitRows)
  const shares = total(shareRows)
  const lineFrom = daysBetween(week.from, today) > 29 ? addDays(today, -29) : week.from
  const others = recent.filter((p) => p.done)
  return {
    ...post,
    title: post.title ?? '',
    visits,
    firstWeekVisits:
      week.to < today && !old ? total(visitRows.filter((r) => between(r.day, week))) : null,
    old,
    averageFirstWeek: others.length ? average(others) : null,
    shares,
    sharesPer100: visits ? (100 * shares) / visits : 0,
    olderThan30: lineFrom !== week.from,
    line: countsByDay(visitRows, lineFrom, today).map((r) => ({ ...r, partial: r.day === today })),
    sources: shareOf(sources, visitRows).map((s) => ({
      ...s,
      label: sourceLabels[s.key],
      other: s.key === 'other',
    })),
    networks: shareOf(networks, shareRows).map((s) => ({ ...s, label: networkLabels[s.key] })),
  }
}
export type PostStats = NonNullable<Awaited<ReturnType<typeof readPostStats>>>
