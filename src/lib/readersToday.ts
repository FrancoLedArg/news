import type { Payload } from 'payload'

import { argentinaDay } from './blockStatus'
import { postCounts, siteCounts, sources } from './readerCounts'
import { addDays, placeShares, sourceLabels } from './stats'

const percentOf = (all: number) => (n: number) => (all ? Math.round((100 * n) / all) : 0)

/** The start screen's readers column (#104): today's numbers and the last 14 days, by Argentina day. */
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
