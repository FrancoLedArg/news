import type { Payload } from 'payload'

/** How many categories sit in the header; "Secciones" opens the rest. */
const inHeader = 6

/**
 * Categories for the menu, only those with at least one published post. `main`: the first 6 in the order staff
 * dragged them, each with its newest published post. `all`: every one, A to Z.
 */
export async function menuCategories(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'categories',
    sort: '_order',
    pagination: false,
    select: { name: true, slug: true },
  })
  // shortcut: one query per category, fine for tens of categories; batch it if staff make hundreds.
  const newest = await Promise.all(
    docs.map(async ({ id }) => {
      const { docs: posts } = await payload.find({
        collection: 'posts',
        where: { categories: { in: [id] }, _status: { equals: 'published' } },
        sort: ['-publishedAt', '-id'],
        limit: 1,
        depth: 0,
        select: { title: true, slug: true },
      })
      return posts[0]
    }),
  )
  const withPosts = docs.flatMap((category, i) =>
    newest[i] ? [{ ...category, newest: newest[i] }] : [],
  )
  return {
    main: withPosts.slice(0, inHeader),
    all: withPosts
      .map(({ id, name, slug }) => ({ id, name, slug }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es')),
  }
}

export type Menu = Awaited<ReturnType<typeof menuCategories>>
