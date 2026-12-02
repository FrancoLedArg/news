import type { Payload, Where } from 'payload'

import { oneDay } from './blockStatus'

const batch = 200

/** An upload value is an image id, or the image itself when something populated it. */
const add = (value: unknown, used: Set<string>) => {
  const id = typeof value === 'object' && value ? (value as { id?: unknown }).id : value
  if (id != null) used.add(String(id))
}

/** Every photo inside a post's text: Lexical upload nodes, at any depth (lists, blocks). */
function addTextPhotos(node: unknown, used: Set<string>) {
  if (!node || typeof node !== 'object') return
  const { type, relationTo, value } = node as Record<string, unknown>
  if (type === 'upload' && relationTo === 'images') add(value, used)
  for (const child of Object.values(node)) addTextPhotos(child, used)
}

/** Reads every row in id order. Paging by "after this id" never skips a row when others are deleted meanwhile. */
async function eachRow<T extends { id: number | string }>(
  read: (where: Where) => Promise<{ docs: T[]; hasNextPage: boolean }>,
  use: (row: T) => void,
) {
  let where: Where = {}
  for (;;) {
    const { docs, hasNextPage } = await read(where)
    docs.forEach(use)
    if (!hasNextPage || docs.length === 0) return
    where = { id: { greater_than: docs.at(-1)!.id } }
  }
}

/**
 * The nightly clean-up (#109): deletes, through Payload so every size file goes, each image uploaded more than
 * 24 hours ago that nothing points to. Pointing: a post's main photo or a photo in its text, in the post itself or
 * in any saved version (drafts and the Papelera included), and a block's image or phone image (Papelera included).
 * Returns how many it deleted.
 */
export async function cleanUpImages(payload: Payload, now = new Date()): Promise<number> {
  const { docs: old } = await payload.find({
    collection: 'images',
    where: { createdAt: { less_than: new Date(now.getTime() - oneDay).toISOString() } },
    pagination: false,
    depth: 0,
    select: { createdAt: true },
  })
  if (old.length === 0) return 0

  const used = new Set<string>()
  const rows = { depth: 0, limit: batch, sort: 'id', trash: true } as const
  // The post itself: its version may be gone (Payload keeps the newest 100), but its photo still shows.
  await eachRow(
    (where) =>
      payload.find({
        collection: 'posts',
        where,
        ...rows,
        select: { coverImage: true, body: true },
      }),
    (post) => {
      add(post.coverImage, used)
      addTextPhotos(post.body, used)
    },
  )
  // Every saved version, drafts too, so restoring one brings its photos back.
  await eachRow(
    (where) =>
      payload.findVersions({
        collection: 'posts',
        where,
        ...rows,
        select: { version: { coverImage: true, body: true } },
      }),
    ({ version }) => {
      add(version.coverImage, used)
      addTextPhotos(version.body, used)
    },
  )
  await eachRow(
    (where) =>
      payload.find({
        collection: 'blocks',
        where,
        ...rows,
        select: { image: true, phoneImage: true },
      }),
    (block) => {
      add(block.image, used)
      add(block.phoneImage, used)
    },
  )

  const unused = old.filter((image) => !used.has(String(image.id))).map((image) => image.id)
  if (unused.length === 0) return 0
  const { docs, errors } = await payload.delete({
    collection: 'images',
    where: { id: { in: unused } },
  })
  if (errors.length > 0) payload.logger.error({ errors }, 'Could not delete some unused images')
  return docs.length
}
