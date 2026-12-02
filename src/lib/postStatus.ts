import type { Payload } from 'payload'

/**
 * Borradores + pendientes, from every staff member: posts whose latest version is a draft. `draft: true` reads each
 * post's latest version, so a published post with unpublished changes counts and a plain published one doesn't.
 */
export async function countDraftsAndPending(payload: Payload) {
  const { totalDocs } = await payload.find({
    collection: 'posts',
    draft: true,
    where: { _status: { equals: 'draft' } },
    limit: 1,
    depth: 0,
    select: {},
  })
  return totalDocs
}
