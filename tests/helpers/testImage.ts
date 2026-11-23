import sharp from 'sharp'

/**
 * A plain-colour JPEG made in memory, so no image files are committed. Large sizes stay a few KB.
 */
export async function testImageFile({ width, height }: { width: number; height: number }) {
  const data = await sharp({
    create: { width, height, channels: 3, background: { r: 30, g: 90, b: 160 } },
  })
    .jpeg()
    .toBuffer()
  return { data, mimetype: 'image/jpeg', name: `prueba-${width}x${height}.jpg`, size: data.length }
}
