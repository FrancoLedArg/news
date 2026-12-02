import type { Payload, PayloadRequest } from 'payload'

type Ref = number | string | { id: number }
const idOf = (ref: Ref) => (typeof ref === 'object' ? ref.id : Number(ref))
export const categoryIds = (refs: Ref[] | null | undefined) => (refs ?? []).map(idOf)

/** Posts whose live copy or newest draft uses the category, Papelera included: the ones a delete must move. */
export async function postsUsingCategory(payload: Payload, id: number, req?: PayloadRequest) {
  const [live, drafts] = await Promise.all([
    payload.find({
      collection: 'posts',
      where: { categories: { in: [id] } },
      depth: 0,
      pagination: false,
      // A restored post must not come back without a category.
      trash: true,
      req,
    }),
    payload.findVersions({
      collection: 'posts',
      where: { latest: { equals: true }, 'version.categories': { in: [id] } },
      depth: 0,
      pagination: false,
      trash: true,
      req,
    }),
  ])
  return { live: live.docs, drafts: drafts.docs }
}

/** How many posts use the category, each counted once, and how many of them already have each other category. */
export async function categoryUsage(payload: Payload, id: number) {
  const { live, drafts } = await postsUsingCategory(payload, id)
  const byPost = new Map<number, Set<number>>()
  const add = (post: Ref, refs: Ref[] | null | undefined) => {
    const set = byPost.get(idOf(post)) ?? new Set()
    for (const c of categoryIds(refs)) if (c !== id) set.add(c)
    byPost.set(idOf(post), set)
  }
  for (const post of live) add(post, post.categories)
  for (const draft of drafts) add(draft.parent, draft.version.categories)
  const alsoIn: Record<number, number> = {}
  for (const set of byPost.values()) for (const c of set) alsoIn[c] = (alsoIn[c] ?? 0) + 1
  return { total: byPost.size, alsoIn }
}
