import { argentinaDay, oneDay } from '@/utils/argentinaTime'

const minute = 60_000
const hour = 60 * minute
// Fixed, so the server and every browser write the same date (ICU data differs: "sept" or "sep.").
const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/**
 * How old a post is, as the site's cards show it, in Argentina time: "Hace 40 min", "Hace 2 h", "Ayer", then
 * "24 nov" ("24 nov 2025" from an earlier year). `fresh` (under one hour) adds the small red square (#89).
 */
export function ageLabel(published: Date, now: Date) {
  const age = now.getTime() - published.getTime()
  if (age < hour) return { text: `Hace ${Math.max(1, Math.floor(age / minute))} min`, fresh: true }
  const day = argentinaDay(published)
  const today = argentinaDay(now)
  if (day === today) return { text: `Hace ${Math.floor(age / hour)} h`, fresh: false }
  if (day === argentinaDay(new Date(now.getTime() - oneDay))) return { text: 'Ayer', fresh: false }
  const [year, month, date] = day.split('-')
  const text = `${Number(date)} ${months[Number(month) - 1]}`
  return { text: year === today.slice(0, 4) ? text : `${text} ${year}`, fresh: false }
}
