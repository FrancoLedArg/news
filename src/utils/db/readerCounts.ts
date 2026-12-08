import { sql, type SQL } from 'drizzle-orm'

import { db } from '@/lib/db'
import { argentinaDay, oneDay } from '@/utils/blockStatus'
import type { Network, PostKind, SiteKind, Source } from '@/utils/readerCounts'

/**
 * Reader statistics (ADR 0010): running totals per Argentina day in `reader_site_counts` and `reader_post_counts`.
 * Counting a visit refreshes nothing: no page shows the counts, so these writes skip `refreshSite()`.
 */

function addSite(day: string, kind: SiteKind, key: string) {
  return db.execute(sql`
    insert into reader_site_counts (day, kind, key, count) values (${day}, ${kind}, ${key}, 1)
    on conflict (day, kind, key) do update set count = reader_site_counts.count + 1`)
}

// A post id that doesn't exist adds nothing.
function addPost(day: string, post: number, kind: PostKind, key: string) {
  return db.execute(sql`
    insert into reader_post_counts (day, post_id, kind, key, count)
    select ${day}, ${post}, ${kind}, ${key}, 1 where exists (select 1 from posts where id = ${post})
    on conflict (day, post_id, kind, key) do update set count = reader_post_counts.count + 1`)
}

/** One counted page view, on the day of `now` in Argentina. */
export async function addVisit(
  visit: { post?: number; source: Source; device: 'phone' | 'computer'; place: string },
  now = new Date(),
) {
  const day = argentinaDay(now)
  await Promise.all([
    addSite(day, 'source', visit.source),
    addSite(day, 'device', visit.device),
    addSite(day, 'place', visit.place),
    visit.post && addPost(day, visit.post, 'source', visit.source),
  ])
}

/** One click on a post's share button. */
export async function addShare(post: number, network: Network, now = new Date()) {
  await addPost(argentinaDay(now), post, 'share', network)
}

type Row = { day?: string; post?: number; key?: string; count: number }
const column = { day: 'day::text as day', post: 'post_id as post', key: 'key' } as const

async function sum(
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
  return sum('reader_site_counts', sql`kind = ${kind} and day between ${from} and ${to}`, by)
}

/** Per-post totals, like `siteCounts`; `post` limits them to one post. */
export function postCounts(
  { kind, from, to, post }: { kind: PostKind; from: string; to: string; post?: number },
  by: ('day' | 'post' | 'key')[],
) {
  const onePost = post === undefined ? sql`` : sql` and post_id = ${post}`
  return sum(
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
  const rows = await sum(
    'reader_post_counts',
    sql`kind = 'source' and day between ${from} and ${argentinaDay(now)}
      and post_id in (select id from posts where deleted_at is null)`,
    ['post'],
  )
  return rows
    .map(({ post, count }) => ({ post: post!, count }))
    .sort((a, b) => b.count - a.count || a.post - b.post)
}
