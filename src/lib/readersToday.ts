import type { Payload } from 'payload'

import { argentinaDay } from './blockStatus'
import { postCounts, siteCounts, sources, type Source } from './readerCounts'

/** The start screen's readers column (#104): today's numbers and the last 14 days, by Argentina day. */

export const sourceLabels: Record<Source, string> = {
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  google: 'Google',
  direct: 'Directo',
  other: 'Otros',
}

type Row = { key?: string; count: number }
const total = (rows: Row[]) => rows.reduce((sum, r) => sum + r.count, 0)
const percentOf = (all: number) => (n: number) => (all ? Math.round((100 * n) / all) : 0)
// Day strings step in UTC, so no time zone can shift them.
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

/**
 * Desde dónde leen: the top 4 provinces, then "Otras provincias" (with Argentina, province unknown) and "Fuera de
 * Argentina" (other country codes). Cloudflare's `XX` (nowhere known) is left out of the shares.
 */
export function placeShares(rows: Row[]) {
  const known = rows.filter((r) => r.key !== 'XX')
  const pct = percentOf(total(known))
  const abroad = known.filter((r) => /^[A-Z][A-Z0-9]$/.test(r.key!) && r.key !== 'AR')
  const argentina = known.filter((r) => !abroad.includes(r))
  const top = argentina
    .filter((r) => r.key !== 'AR')
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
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

export async function readersToday(payload: Payload, now: Date) {
  const today = argentinaDay(now)
  const from = addDays(today, -13)
  const span = { from: today, to: today }
  const [perDay, shares, bySource, byPlace] = await Promise.all([
    siteCounts(payload, { kind: 'source', from, to: today }, ['day']),
    postCounts(payload, { kind: 'share', ...span }, []),
    siteCounts(payload, { kind: 'source', ...span }, ['key']),
    siteCounts(payload, { kind: 'place', ...span }, ['key']),
  ])
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(from, i)
    return { day, count: perDay.find((r) => r.day === day)?.count ?? 0 }
  })
  const visits = days[13].count
  const pct = percentOf(visits)
  return {
    visits,
    shares: shares[0].count,
    days,
    sources: sources.map((key) => ({
      label: sourceLabels[key],
      percent: pct(bySource.find((r) => r.key === key)?.count ?? 0),
    })),
    places: placeShares(byPlace),
  }
}
