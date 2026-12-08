import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { mediaDir } from '@/utils/db/images'

/**
 * Sends an uploaded image from media/ (#168). Only a plain file name: anything with a folder in it is not found.
 * A file never changes (each upload gets a new name), so browsers and Cloudflare keep it forever.
 * shortcut: the minimum the site needs to show images; ticket 3 (#175) owns this route.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  const notFound = () => new Response('Imagen no encontrada.', { status: 404 })
  if (!/^[\w-]+\.webp$/.test(file)) return notFound()
  try {
    const data = await readFile(path.join(mediaDir, file))
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch {
    return notFound()
  }
}
