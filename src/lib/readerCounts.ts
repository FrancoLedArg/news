import { sql, type PostgresAdapterArgs } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { argentinaDay } from './blockStatus'

/**
 * Reader statistics (ADR 0010): running totals per Argentina day, never one row per visit, no IPs, no cookies.
 * - Site-wide, every counted page: visits by `source`, by `device` and by `place` (province, or country outside
 *   Argentina).
 * - Per post: visits by `source`, and share clicks by `share` network.
 */
export const sources = ['whatsapp', 'facebook', 'google', 'direct', 'other'] as const
export const networks = ['whatsapp', 'facebook', 'copy', 'device'] as const
export type Source = (typeof sources)[number]
export type Network = (typeof networks)[number]

type SiteKind = 'source' | 'device' | 'place'
type PostKind = 'source' | 'share'

// ISO 3166-2:AR letters, as Cloudflare's cf-region-code sends them.
const provinces: Record<string, string> = {
  A: 'Salta',
  B: 'Buenos Aires',
  C: 'Ciudad de Buenos Aires',
  D: 'San Luis',
  E: 'Entre Ríos',
  F: 'La Rioja',
  G: 'Santiago del Estero',
  H: 'Chaco',
  J: 'San Juan',
  K: 'Catamarca',
  L: 'La Pampa',
  M: 'Mendoza',
  N: 'Misiones',
  P: 'Formosa',
  Q: 'Neuquén',
  R: 'Río Negro',
  S: 'Santa Fe',
  T: 'Tucumán',
  U: 'Chubut',
  V: 'Tierra del Fuego',
  W: 'Corrientes',
  X: 'Córdoba',
  Y: 'Jujuy',
  Z: 'Santa Cruz',
}

/**
 * Where a visit came from, by Cloudflare's location headers: the province name in Argentina, `AR` when the province
 * is unknown, the country code elsewhere, and Cloudflare's `XX` when nothing is known.
 */
export function placeOf(headers: Headers) {
  const country = headers.get('cf-ipcountry')?.toUpperCase() ?? ''
  if (!/^[A-Z][A-Z0-9]$/.test(country)) return 'XX'
  if (country !== 'AR') return country
  const code = (headers.get('cf-region-code') ?? '').toUpperCase().replace(/^AR-/, '')
  return provinces[code] ?? 'AR'
}

/** The two tables, added through the adapter's schema hook so Payload's migrations create them (ADR 0004). */
export const readerTables: NonNullable<PostgresAdapterArgs['beforeSchemaInit']>[number] = ({
  adapter,
  schema,
}) => {
  const columns = {
    id: { name: 'id', type: 'serial', primaryKey: true },
    day: { name: 'day', type: 'varchar', notNull: true }, // YYYY-MM-DD, Argentina time
    kind: { name: 'kind', type: 'varchar', notNull: true },
    key: { name: 'key', type: 'varchar', notNull: true },
    count: { name: 'count', type: 'integer', notNull: true },
  } as const
  adapter.rawTables.reader_site_counts = {
    name: 'reader_site_counts',
    columns,
    indexes: {
      reader_site_counts_day_kind_key: {
        name: 'reader_site_counts_day_kind_key',
        on: ['day', 'kind', 'key'],
        unique: true,
      },
    },
  }
  adapter.rawTables.reader_post_counts = {
    name: 'reader_post_counts',
    columns: {
      ...columns,
      post: {
        name: 'post_id',
        type: 'integer',
        notNull: true,
        reference: { name: 'id', table: 'posts', onDelete: 'cascade' },
      },
    },
    indexes: {
      reader_post_counts_day_post_kind_key: {
        name: 'reader_post_counts_day_post_kind_key',
        on: ['day', 'post', 'kind', 'key'],
        unique: true,
      },
      reader_post_counts_post: { name: 'reader_post_counts_post_idx', on: 'post' },
    },
  }
  return schema
}

function addSite(payload: Payload, day: string, kind: SiteKind, key: string) {
  return payload.db.drizzle.execute(sql`
    insert into reader_site_counts (day, kind, key, count) values (${day}, ${kind}, ${key}, 1)
    on conflict (day, kind, key) do update set count = reader_site_counts.count + 1`)
}

// A post id that doesn't exist adds nothing.
function addPost(payload: Payload, day: string, post: number, kind: PostKind, key: string) {
  return payload.db.drizzle.execute(sql`
    insert into reader_post_counts (day, post_id, kind, key, count)
    select ${day}, ${post}, ${kind}, ${key}, 1 where exists (select 1 from posts where id = ${post})
    on conflict (day, post_id, kind, key) do update set count = reader_post_counts.count + 1`)
}

/** One counted page view, on the day of `now` in Argentina. */
export async function addVisit(
  payload: Payload,
  visit: { post?: number; source: Source; device: 'phone' | 'computer'; place: string },
  now = new Date(),
) {
  const day = argentinaDay(now)
  await Promise.all([
    addSite(payload, day, 'source', visit.source),
    addSite(payload, day, 'device', visit.device),
    addSite(payload, day, 'place', visit.place),
    visit.post && addPost(payload, day, visit.post, 'source', visit.source),
  ])
}

/** One click on a post's share button. */
export function addShare(payload: Payload, post: number, network: Network, now = new Date()) {
  return addPost(payload, argentinaDay(now), post, 'share', network)
}

type Row = { day?: string; post?: number; key?: string; count: number }

async function sum(
  payload: Payload,
  table: 'reader_site_counts' | 'reader_post_counts',
  where: ReturnType<typeof sql>,
  by: ('day' | 'post' | 'key')[],
): Promise<Row[]> {
  const columns = by.map((name) => (name === 'post' ? 'post_id' : name))
  const groups = columns.length ? sql.raw(columns.join(', ')) : undefined
  const { rows } = await payload.db.drizzle.execute(sql`
    select ${groups ? sql`${groups},` : sql``} coalesce(sum(count), 0)::int as count from ${sql.raw(table)}
    where ${where} ${groups ? sql`group by ${groups} order by ${groups}` : sql``}`)
  return rows.map(
    ({ post_id, ...row }) => (post_id === undefined ? row : { ...row, post: post_id }) as Row,
  )
}

/**
 * Site-wide totals between two Argentina days (`YYYY-MM-DD`, both included), grouped by day and/or key. No
 * grouping gives one row with the total.
 */
export function siteCounts(
  payload: Payload,
  { kind, from, to }: { kind: SiteKind; from: string; to: string },
  by: ('day' | 'key')[],
) {
  return sum(
    payload,
    'reader_site_counts',
    sql`kind = ${kind} and day between ${from} and ${to}`,
    by,
  )
}

/** Per-post totals, like `siteCounts`; `post` limits them to one post. */
export function postCounts(
  payload: Payload,
  { kind, from, to, post }: { kind: PostKind; from: string; to: string; post?: number },
  by: ('day' | 'post' | 'key')[],
) {
  const onePost = post === undefined ? sql`` : sql` and post_id = ${post}`
  return sum(
    payload,
    'reader_post_counts',
    sql`kind = ${kind} and day between ${from} and ${to}${onePost}`,
    by,
  )
}

/**
 * Más leídas (#93): posts by visits in the last 7 days (the day of `now` and the 6 before, Argentina time), most
 * read first, posts in the Papelera left out. The caller keeps the first 5 that are still published.
 */
export async function mostRead(payload: Payload, now: Date) {
  const from = argentinaDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000)) // Argentina has no summer time
  // Raw SQL doesn't skip posts in the Papelera the way payload.find does.
  const rows = await sum(
    payload,
    'reader_post_counts',
    sql`kind = 'source' and day between ${from} and ${argentinaDay(now)}
      and post_id in (select id from posts where deleted_at is null)`,
    ['post'],
  )
  return rows
    .map(({ post, count }) => ({ post: post as number, count }))
    .sort((a, b) => b.count - a.count)
}
