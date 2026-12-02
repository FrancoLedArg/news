import type { Payload } from 'payload'

/**
 * Borradores + pendientes, from every staff member: posts whose latest version is a draft (#105). A published post
 * with changes not yet live has a draft as its latest version, so it counts too.
 */
export async function openPostsCount(payload: Payload) {
  const { totalDocs } = await payload.countVersions({
    collection: 'posts',
    where: { latest: { equals: true }, 'version._status': { equals: 'draft' } },
  })
  return totalDocs
}
