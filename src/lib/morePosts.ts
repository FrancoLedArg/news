import type { Payload, Where } from 'payload'

import type { Post } from '../payload-types'

const count = 3
const published: Where = { _status: { equals: 'published' } }
const newestFirst = ['-publishedAt', '-id']
// What a "Más para leer" card shows.
const card = {
  depth: 1,
  select: {
    title: true,
    slug: true,
    coverImage: true,
    categories: true,
    author: true,
    readingTime: true,
  },
  populate: { staff: { name: true }, categories: { name: true } },
} as const

/** "Más para leer" under a post: the 3 newest of its main category, gaps filled from any category, never itself. */
export async function morePosts(payload: Payload, post: Pick<Post, 'id' | 'categories'>) {
  const main = post.categories?.[0]
  const mainId = typeof main === 'object' ? main?.id : main
  const same = mainId
    ? (
        await payload.find({
          collection: 'posts',
          where: {
            and: [published, { id: { not_equals: post.id } }, { categories: { in: [mainId] } }],
          },
          sort: newestFirst,
          limit: count,
          ...card,
        })
      ).docs
    : []
  if (same.length === count) return same
  const { docs: fill } = await payload.find({
    collection: 'posts',
    where: { and: [published, { id: { not_in: [post.id, ...same.map((p) => p.id)] } }] },
    sort: newestFirst,
    limit: count - same.length,
    ...card,
  })
  return [...same, ...fill]
}
