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

  it('makes card, large and link preview sizes in WebP from a large phone photo', async () => {
    const image = await payload.create({
      collection: 'images',
      data: { alt },
      file: await testImageFile({ width: 4000, height: 3000 }),
    })
    expect(image.sizes?.card).toMatchObject({ width: 640, height: 360, mimeType: 'image/webp' })
    expect(image.sizes?.large).toMatchObject({ width: 1200, height: 900, mimeType: 'image/webp' })
    expect(image.sizes?.linkPreview).toMatchObject({
      width: 1200,
      height: 630,
      mimeType: 'image/webp',
    })
  })

  it('makes the fixed crops of post photos, and a large uncropped size', async () => {
    const image = await payload.create({
      collection: 'images',
      data: { alt: `${alt} recortes` },
      file: await testImageFile({ width: 4000, height: 3000 }),
    })
    expect(image.sizes).toMatchObject({
      wide: { width: 1600, height: 1000 },
      portrait: { width: 960, height: 1200 },
      landscape: { width: 1200, height: 800 },
      square: { width: 400, height: 400 },
      full: { width: 2000, height: 1500 },
    })
  })

  it('cuts the crops around the focal point, and again when staff move it', async () => {
    // Left half red, right half blue: a square crop shows only one of them.
    const halves = await sharp({
      create: { width: 4000, height: 2000, channels: 3, background: { r: 255, g: 0, b: 0 } },
    })
      .composite([
        {
          input: { create: { width: 2000, height: 2000, channels: 3, background: '#0000ff' } },
          left: 2000,
          top: 0,
        },
      ])
      .jpeg()
      .toBuffer()
    const squareColour = async (image: { sizes?: { square?: { filename?: string | null } } }) => {
      const file = await readFile(path.resolve('media', image.sizes!.square!.filename!))
      const { dominant } = await sharp(file).stats()
      return dominant.r > dominant.b ? 'red' : 'blue'
    }

    const image = await payload.create({
      collection: 'images',
      data: { alt: `${alt} foco`, focalX: 10, focalY: 50 },
      file: { data: halves, mimetype: 'image/jpeg', name: 'mitades.jpg', size: halves.length },
    })
    expect(await squareColour(image)).toBe('red')

    // The admin's "Editar imagen" sends the new focal point this way.
    const moved = await payload.update({
      collection: 'images',
      id: image.id,
      data: {},
      req: { query: { uploadEdits: { focalPoint: { x: 90, y: 50 } } } },
    })
    expect(moved.focalX).toBe(90)
    expect(await squareColour(moved)).toBe('blue')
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
