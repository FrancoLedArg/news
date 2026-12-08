/**
 * Where each post of a list page goes (#91, #94), newest first. Page 1: the first post, then 2 half-width cards,
 * then 3 third-width cards, then rows. A step that can't be filled is skipped, and the posts left over become rows.
 * From page 2 on, every post is a row.
 */
export function placePosts<T>(posts: T[], page: number) {
  const placed = {
    first: undefined as T | undefined,
    halves: [] as T[],
    thirds: [] as T[],
    rows: posts,
  }
  if (page > 1 || posts.length === 0) return placed
  const [first, ...rest] = posts
  const halves = rest.length >= 2 ? rest.slice(0, 2) : []
  const afterHalves = rest.slice(halves.length)
  const thirds = halves.length && afterHalves.length >= 3 ? afterHalves.slice(0, 3) : []
  return { first, halves, thirds, rows: afterHalves.slice(thirds.length) }
}
