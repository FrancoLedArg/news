import path from 'node:path'

import { db } from '@/lib/db'
import { images } from '@/lib/db/schema'
import { refreshSite } from '@/utils/refreshSite'

export type Image = Pick<typeof images.$inferSelect, 'id' | 'filename' | 'alt' | 'width' | 'height'>

/** The folder with every image file (the Docker volume in production, ADR 0001). */
export const mediaDir = path.join(process.cwd(), 'media')

/** The address the site shows an image at (`src/app/media/[file]/route.ts`). */
export const imageUrl = (image: Pick<Image, 'filename'>) => `/media/${image.filename}`

/**
 * Saves the row of an image whose WebP file is already in media/. shortcut: only the row, for the seed and tests;
 * ticket 3 (#175) adds the upload with sharp's checks and the nightly clean-up here.
 */
export async function addImage(image: Omit<Image, 'id'>) {
  const [row] = await db.insert(images).values(image).returning()
  refreshSite()
  return row
}
