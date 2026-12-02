import type { Payload, Where } from 'payload'

import type { Post } from '../payload-types'

export type PostStatus = 'draft' | 'pending' | 'published'

export const postStatusLabels: Record<PostStatus, string> = {
  draft: 'Borrador',
  pending: 'Pendiente',
  published: 'Publicada',
}

/**
 * A post's Estado, read from its latest version (#105). Payload works out its own "changed" only after loading a
 * page, so it can't be filtered on; the publishedAt marker (set on first publish, never cleared) can.
 * Known limit: a post taken off the site also reads as Pendiente.
 */
export function postStatus({
  _status,
  publishedAt,
}: Pick<Post, '_status' | 'publishedAt'>): PostStatus {
  if (_status === 'published') return 'published'
  return publishedAt ? 'pending' : 'draft'
}

/**
 * Whether the post has a page on the site, given its latest version. A Pendiente post may be a live post with newer
 * changes or one taken off the site; only the published copy (read without `draft`) tells them apart.
 */
export async function isLive(payload: Payload, post: Pick<Post, 'id' | '_status' | 'publishedAt'>) {
  const status = postStatus(post)
  if (status !== 'pending') return status === 'published'
  const copy = await payload.findByID({
    collection: 'posts',
    id: post.id,
    select: { _status: true },
    depth: 0,
    disableErrors: true,
  })
  return copy?._status === 'published'
}

/** The same rule as `postStatus`, as conditions for a query with `draft: true` (the latest versions). */
export const postStatusWhere: Record<PostStatus, Where[]> = {
  draft: [{ _status: { equals: 'draft' } }, { publishedAt: { exists: false } }],
  pending: [{ _status: { equals: 'draft' } }, { publishedAt: { exists: true } }],
  published: [{ _status: { equals: 'published' } }],
}

/**
 * Borradores + pendientes, from every staff member: posts whose latest version is a draft (#105). A published post
 * with changes not yet live has a draft as its latest version, so it counts too. Posts in the Papelera don't.
 */
export async function openPostsCount(payload: Payload) {
  const { totalDocs } = await payload.countVersions({
    collection: 'posts',
    // countVersions doesn't skip trashed posts by itself.
    where: {
      latest: { equals: true },
      'version._status': { equals: 'draft' },
      'version.deletedAt': { exists: false },
    },
  })
  return totalDocs
}
