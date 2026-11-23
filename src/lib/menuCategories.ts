import type { Payload } from 'payload'

/** Categories for the menu: only those with at least one published post, in the order staff dragged them. */
export async function menuCategories(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'categories',
    sort: '_order',
    pagination: false,
    select: { name: true, slug: true },
  })
  const publishedCounts = await Promise.all(
    docs.map(({ id }) =>
      payload.count({
        collection: 'posts',
        where: { categories: { in: [id] }, _status: { equals: 'published' } },
      }),
    ),
  )
  return docs.filter((_, i) => publishedCounts[i].totalDocs > 0)
}
