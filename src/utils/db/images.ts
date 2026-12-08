import { randomUUID } from 'node:crypto'
import { mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { gt, inArray, lt } from 'drizzle-orm'
import sharp from 'sharp'

import { env } from '@/config/env'
import { db } from '@/lib/db'
import { blocks, images, posts } from '@/lib/db/schema'
import { photoIds } from '@/utils/postBody'
import { refreshSite } from '@/utils/refreshSite'

export type Image = Pick<typeof images.$inferSelect, 'id' | 'filename' | 'alt' | 'width' | 'height'>

/** The folder with every image file (the Docker volume in production, ADR 0001). */
export const mediaDir = path.resolve(env.MEDIA_DIR)

/** The address the site shows an image at (`src/app/media/[file]/route.ts`). */
export const imageUrl = (image: Pick<Image, 'filename'>) => `/media/${image.filename}`

/** The images with these IDs, in one query (a post's text loads all its photos at once, #169). */
export async function imagesByIds(ids: number[]): Promise<Image[]> {
  if (ids.length === 0) return []
  const { id, filename, alt, width, height } = images
  return db.select({ id, filename, alt, width, height }).from(images).where(inArray(images.id, ids))
}

/** The largest file staff can upload (#168); `serverActions.bodySizeLimit` in next.config.ts leaves room for it. */
export const maxUploadBytes = 15 * 1024 * 1024

/** A part of the image in its pixels, as staff see it (turned the right way up). */
export type CropBox = { left: number; top: number; width: number; height: number }

/** An upload refused for a reason staff can fix; the message is for them. */
export class ImageRefused extends Error {}

const formats = ['jpeg', 'png', 'webp']

/**
 * The upload (#168): checks the file really is a JPEG, PNG or WebP (sharp reads it; its default size limits stay
 * on), turns it the right way up, cuts the crop box if staff chose one, and keeps one WebP of at most 1200 pixels
 * wide, without the camera data, under a new name. Returns the row and its address.
 */
export async function saveImage({
  file,
  alt,
  crop,
}: {
  file: Buffer
  alt: string
  crop?: CropBox
}) {
  alt = alt.trim()
  if (!alt) throw new ImageRefused('Falta la descripción.')

  const meta = await sharp(file)
    .metadata()
    .catch(() => null)
  if (!meta || !formats.includes(meta.format)) {
    throw new ImageRefused('El archivo no es una imagen JPG, PNG o WebP.')
  }

  let image = sharp(file).autoOrient()
  if (crop) {
    const { width, height } = meta.autoOrient
    const inside =
      Object.values(crop).every(Number.isInteger) &&
      crop.left >= 0 &&
      crop.top >= 0 &&
      crop.width > 0 &&
      crop.height > 0 &&
      crop.left + crop.width <= width &&
      crop.top + crop.height <= height
    if (!inside) throw new ImageRefused('El recorte se sale de la imagen.')
    image = image.extract(crop)
  }
  const { data, info } = await image
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true })

  const filename = `${randomUUID()}.webp`
  await mkdir(mediaDir, { recursive: true })
  // A file left without its row (the insert failed) is deleted by the nightly clean-up.
  await writeFile(path.join(mediaDir, filename), data)
  const row = await addImage({ filename, alt, width: info.width, height: info.height })
  return { ...row, url: imageUrl(row) }
}

/** Saves the row of an image whose WebP file is already in media/ (the upload, and the seed). */
export async function addImage(image: Omit<Image, 'id'>) {
  const [row] = await db.insert(images).values(image).returning()
  refreshSite()
  return row
}

const oneDay = 24 * 60 * 60 * 1000
const batch = 500

/**
 * Every image something points to (#168): a post's cover and the photos in its text, the same two inside its
 * `draft`, and a block's image and phone image. Posts and blocks in the Papelera count. A new field that points to
 * an image must be added here, with a test, or its images get deleted at night.
 */
async function usedImageIds() {
  const used = new Set<number>()
  const add = (id: unknown) => Number.isInteger(id) && used.add(id as number)

  // In batches by id: post texts are the big part of the database.
  for (let after = 0; ;) {
    const rows = await db
      .select({ id: posts.id, cover: posts.coverImageId, body: posts.body, draft: posts.draft })
      .from(posts)
      .where(gt(posts.id, after))
      .orderBy(posts.id)
      .limit(batch)
    for (const post of rows) {
      const draft = (post.draft ?? {}) as { coverImageId?: unknown; body?: unknown }
      ;[post.cover, draft.coverImageId, ...photoIds(post.body), ...photoIds(draft.body)].forEach(
        add,
      )
    }
    if (rows.length < batch) break
    after = rows[rows.length - 1].id
  }

  const blockImages = await db
    .select({ image: blocks.imageId, phone: blocks.phoneImageId })
    .from(blocks)
  blockImages.forEach((b) => [b.image, b.phone].forEach(add))
  return used
}

/** The files in media/, or none when nothing was ever uploaded. */
const mediaFiles = () =>
  readdir(mediaDir).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return []
    throw error
  })

/**
 * The nightly clean-up (#168, called by /internal/clean-images): deletes the images uploaded more than 24 hours ago
 * that nothing uses, row and file, and the files in media/ older than that with no row (left by a failed upload).
 * The 24 hours cover an image picked in a form that is not saved yet. Returns how many of each it deleted.
 */
export async function cleanUpImages(now = new Date()) {
  const dayAgo = new Date(now.getTime() - oneDay)
  const old = await db
    .select({ id: images.id, filename: images.filename })
    .from(images)
    .where(lt(images.createdAt, dayAgo))
  const used = old.length > 0 ? await usedImageIds() : new Set<number>()
  const unused = old.filter((image) => !used.has(image.id))

  if (unused.length > 0) {
    const ids = unused.map((image) => image.id)
    await db.delete(images).where(inArray(images.id, ids))
    await Promise.all(
      unused.map((image) => unlink(path.join(mediaDir, image.filename)).catch(() => {})),
    )
    refreshSite()
  }

  const known = new Set(
    (await db.select({ filename: images.filename }).from(images)).map((r) => r.filename),
  )
  let files = 0
  for (const file of await mediaFiles()) {
    const where = path.join(mediaDir, file)
    if (known.has(file) || (await stat(where)).mtime >= dayAgo) continue
    await unlink(where)
    files++
  }
  return { images: unused.length, files }
}
