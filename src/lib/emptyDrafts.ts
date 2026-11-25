import type { Payload } from 'payload'

/**
 * Autosave saves a new post as soon as staff press "Crear" (#70). A draft that never got a title and was left for a
 * day is one nobody started, so the 30-minute timer deletes it. Never touches a post that was ever published.
 */
export async function deleteEmptyDrafts(payload: Payload, now = new Date()) {
  const { docs } = await payload.delete({
    collection: 'posts',
    where: {
      _status: { equals: 'draft' },
      publishedAt: { exists: false },
      updatedAt: { less_than: new Date(now.getTime() - 864e5).toISOString() },
      or: [{ title: { exists: false } }, { title: { equals: '' } }],
    },
  })
  return docs.length
}
