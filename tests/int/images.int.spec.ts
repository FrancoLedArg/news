import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload, Payload } from 'payload'
import sharp from 'sharp'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { testImageFile } from '../helpers/testImage'

let payload: Payload
const alt = 'Imagen int de prueba'

describe('Images', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  afterAll(async () => {
    await payload.delete({ collection: 'images', where: { alt: { like: alt } } })
  })

  it('makes card, wide, large and link preview sizes in WebP from a large phone photo', async () => {
    const image = await payload.create({
      collection: 'images',
      data: { alt },
      file: await testImageFile({ width: 4000, height: 3000 }),
    })
    expect(image.sizes?.card).toMatchObject({ width: 640, height: 360, mimeType: 'image/webp' })
    expect(image.sizes?.wide).toMatchObject({ width: 1200, height: 675, mimeType: 'image/webp' })
    expect(image.sizes?.large).toMatchObject({ width: 1200, height: 900, mimeType: 'image/webp' })
    expect(image.sizes?.linkPreview).toMatchObject({
      width: 1200,
      height: 630,
      mimeType: 'image/webp',
    })
  })

  it('still makes a 1200×630 link preview from a small image', async () => {
    const image = await payload.create({
      collection: 'images',
      data: { alt: `${alt} chica` },
      file: await testImageFile({ width: 300, height: 200 }),
    })
    expect(image.sizes?.linkPreview).toMatchObject({ width: 1200, height: 630 })
  })

  it('stores the uploaded photo without its camera data (such as where it was taken)', async () => {
    const { data, ...file } = await testImageFile({ width: 800, height: 600 })
    const withGps = await sharp(data)
      .withExif({ IFD0: { Artist: 'Fotógrafo' }, IFD3: { GPSLatitudeRef: 'S' } })
      .toBuffer()
    expect((await sharp(withGps).metadata()).exif).toBeDefined()

    const image = await payload.create({
      collection: 'images',
      data: { alt: `${alt} exif` },
      file: { ...file, data: withGps, size: withGps.length },
    })
    const stored = await readFile(path.resolve('media', image.filename!))
    expect((await sharp(stored).metadata()).exif).toBeUndefined()
  })

  it('refuses files that are not photos', async () => {
    await expect(
      payload.create({
        collection: 'images',
        data: { alt: `${alt} svg` },
        file: {
          data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
          mimetype: 'image/svg+xml',
          name: 'x.svg',
          size: 41,
        },
      }),
    ).rejects.toThrow('invalid: file')
  })
})
