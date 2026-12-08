/**
 * A post's state (#105), as the list, the form and the menu count read it. Keep `stateFilters` in
 * src/utils/db/posts.ts, the same rule in SQL, in step with this.
 */
export type PostState = 'borrador' | 'pendiente' | 'publicada'

/** The words staff read (#105). */
export const postStateNames: Record<PostState, string> = {
  borrador: 'Borrador',
  pendiente: 'Pendiente',
  publicada: 'Publicada',
}

/**
 * Borrador: never published. Publicada: on the site with no changes waiting. Pendiente: published once, then
 * changed (`hasDraft`) or taken off the site.
 */
export function postState(post: {
  publishedAt: Date | string | null
  published: boolean
  hasDraft: boolean
}): PostState {
  if (!post.publishedAt) return 'borrador'
  return post.published && !post.hasDraft ? 'publicada' : 'pendiente'
}
