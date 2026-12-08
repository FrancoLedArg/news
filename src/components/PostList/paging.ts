/** Posts on each page of Home and of a category (#94). */
export const perPage = 12

/** How many pages a list of `total` posts takes; an empty list still has its page 1. */
export function pageCount(total: number) {
  return Math.max(1, Math.ceil(total / perPage))
}

/**
 * The page numbers to show, "…" for a gap: the first, the last, and the current page with one on each side (three
 * at either end). Few enough to fit in one line on a phone.
 */
export function pageNumbers(current: number, last: number): (number | '…')[] {
  const from = Math.max(1, Math.min(current - 1, last - 2))
  const to = Math.min(last, Math.max(current + 1, 3))
  const shown = new Set([1, last])
  for (let n = from; n <= to; n++) shown.add(n)
  const sorted = [...shown].sort((a, b) => a - b)
  return sorted.flatMap((n, i) => {
    const before = sorted[i - 1]
    if (before === undefined || n === before + 1) return [n]
    // A gap that would hide a single page shows that page instead.
    return n === before + 2 ? [before + 1, n] : ['…' as const, n]
  })
}
