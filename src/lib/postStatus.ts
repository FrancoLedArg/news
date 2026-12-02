import type { Where } from 'payload'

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

/** The same rule as `postStatus`, as conditions for a query with `draft: true` (the latest versions). */
export const postStatusWhere: Record<PostStatus, Where[]> = {
  draft: [{ _status: { equals: 'draft' } }, { publishedAt: { exists: false } }],
  pending: [{ _status: { equals: 'draft' } }, { publishedAt: { exists: true } }],
  published: [{ _status: { equals: 'published' } }],
}
