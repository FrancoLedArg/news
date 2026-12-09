import { readdir, rm, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'
import { beforeEach, describe, expect, it } from 'vitest'

import { addBlock } from '@/utils/db/blocks'
import { addImage, cleanUpImages, mediaDir, saveImage } from '@/utils/db/images'
import { imageUrl } from '@/utils/imageUrl'
import { addPost } from '@/utils/db/posts'

import { emptyDatabase } from '../../../tests/helpers/db'

/** A plain test picture: left half red, right half blue, so a crop shows which side stayed. */
const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#ff0000' } }).composite([
    {
      input: {
        create: { width: Math.ceil(width / 2), height, channels: 3, background: '#0000ff' },
      },
      left: Math.floor(width / 2),
      top: 0,
    },
  ])
const jpeg = async (width: number, height: number) =>
  sharp(await picture(width, height).png().toBuffer())
    .jpeg()
    .toBuffer()

const savedFile = (image: { filename: string }) => sharp(path.join(mediaDir, image.filename))

describe('Images', () => {
  beforeEach(async () => {
    await emptyDatabase()
    await rm(mediaDir, { recursive: true, force: true })
  })

  it('saves an image’s row and serves it at /media/<file>', async () => {
    const image = await addImage({
      filename: 'plaza.webp',
      alt: 'La plaza',
      width: 1200,
      height: 675,
    })
    expect(image).toMatchObject({
      filename: 'plaza.webp',
      alt: 'La plaza',
      width: 1200,
      height: 675,
    })
    expect(imageUrl(image)).toBe('/media/plaza.webp')
  })

  it('refuses two images with the same file name', async () => {
    const image = { filename: 'plaza.webp', alt: 'La plaza', width: 1200, height: 675 }
    await addImage(image)
    await expect(addImage(image)).rejects.toThrow()
  })

  describe('saveImage (the upload, #168)', () => {
    it('keeps one WebP file at most 1200 pixels wide, with its row', async () => {
      const image = await saveImage({ file: await jpeg(3000, 2000), alt: '  La plaza  ' })

      expect(image).toMatchObject({ alt: 'La plaza', width: 1200, height: 800 })
      expect(image.url).toBe(`/media/${image.filename}`)
      const meta = await savedFile(image).metadata()
      expect(meta).toMatchObject({ format: 'webp', width: 1200, height: 800 })
      expect(await readdir(mediaDir)).toEqual([image.filename])
    })

    it('never makes a small image bigger, and takes PNG and WebP too', async () => {
      const png = await saveImage({ file: await picture(300, 200).png().toBuffer(), alt: 'Chica' })
      const webp = await saveImage({ file: await picture(500, 500).webp().toBuffer(), alt: 'W' })

      expect(png).toMatchObject({ width: 300, height: 200 })
      expect(webp).toMatchObject({ width: 500, height: 500 })
      expect(png.filename).not.toBe(webp.filename)
    })

    it('turns a phone photo the right way up and removes the camera data', async () => {
      const sideways = await sharp(await picture(400, 200).png().toBuffer())
        .jpeg()
        .withMetadata({ orientation: 6 })
        .toBuffer()
      expect((await sharp(sideways).metadata()).orientation).toBe(6)

      const image = await saveImage({ file: sideways, alt: 'De costado' })

      expect(image).toMatchObject({ width: 200, height: 400 })
      const meta = await savedFile(image).metadata()
      expect(meta.exif).toBeUndefined()
      expect(meta.orientation).toBeUndefined()
    })

    it('cuts the crop box out of the image, then shrinks it to 1200 pixels', async () => {
      // From the right (blue) half of a 4000 × 1000 picture, cut to 16:9.
      const image = await saveImage({
        file: await jpeg(4000, 1000),
        alt: 'Azul',
        crop: { left: 2100, top: 0, width: 1600, height: 900 },
      })

      expect(image).toMatchObject({ width: 1200, height: 675 })
      const { dominant } = await savedFile(image).stats()
      expect(dominant.b).toBeGreaterThan(200)
      expect(dominant.r).toBeLessThan(60)
    })

    it.each([
      ['an SVG', '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'],
      ['a text file named like a photo', 'esto no es una foto'],
      ['a GIF', 'gif'],
    ])('refuses %s', async (_name, content) => {
      const file =
        content === 'gif'
          ? await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } })
              .gif()
              .toBuffer()
          : Buffer.from(content)

      await expect(saveImage({ file, alt: 'Foto' })).rejects.toThrow(
        'El archivo no es una imagen JPG, PNG o WebP.',
      )
      await expect(readdir(mediaDir)).rejects.toThrow()
    })

    it.each([
      { left: -1, top: 0, width: 100, height: 100 },
      { left: 0, top: 0, width: 801, height: 100 },
      { left: 700, top: 500, width: 101, height: 100 },
      { left: 0, top: 0, width: 0, height: 100 },
      { left: 0.5, top: 0, width: 100, height: 100 },
    ])('refuses a crop box outside the image: %o', async (crop) => {
      await expect(saveImage({ file: await jpeg(800, 600), alt: 'Foto', crop })).rejects.toThrow(
        'El recorte se sale de la imagen.',
      )
    })

    it('refuses an image without a description', async () => {
      await expect(saveImage({ file: await jpeg(800, 600), alt: '   ' })).rejects.toThrow(
        'Falta la descripción.',
      )
    })
  })

  describe('cleanUpImages (the nightly clean-up, #168)', () => {
    const upload = async (alt: string) => saveImage({ file: await jpeg(40, 30), alt })
    const photoIn = (imageId: number) => ({
      root: { type: 'root', children: [{ type: 'photo', imageId, caption: '', credit: '' }] },
    })
    // The clean-up runs a day and a bit after these uploads.
    const tomorrow = () => new Date(Date.now() + 25 * 60 * 60 * 1000)
    const files = async () => (await readdir(mediaDir)).sort()

    it('keeps every image something uses, Papelera included, and deletes the old unused ones', async () => {
      const used = {
        cover: await upload('cover'),
        body: await upload('body'),
        draftCover: await upload('draftCover'),
        draftBody: await upload('draftBody'),
        trashedCover: await upload('trashedCover'),
        blockImage: await upload('blockImage'),
        blockPhone: await upload('blockPhone'),
        trashedBlock: await upload('trashedBlock'),
      }
      const unused = await upload('unused')
      await addPost({
        title: 'Nota',
        summary: 'B',
        categoryIds: [],
        coverImageId: used.cover.id,
        body: photoIn(used.body.id),
        draft: { coverImageId: used.draftCover.id, body: photoIn(used.draftBody.id) },
        publishedAt: new Date(),
      })
      await addPost({
        title: 'En la Papelera',
        summary: 'B',
        categoryIds: [],
        coverImageId: used.trashedCover.id,
        deletedAt: new Date(),
      })
      await addBlock({
        type: 'ad',
        location: 'banner',
        imageId: used.blockImage.id,
        phoneImageId: used.blockPhone.id,
      })
      await addBlock({
        type: 'ad',
        location: 'side',
        imageId: used.trashedBlock.id,
        deletedAt: new Date(),
      })

      expect(await cleanUpImages(tomorrow())).toEqual({ images: 1, files: 0 })

      expect(await files()).toEqual(
        Object.values(used)
          .map((i) => i.filename)
          .sort(),
      )
      expect(await files()).not.toContain(unused.filename)
    })

    it('keeps unused images uploaded less than 24 hours ago: their post may not be saved yet', async () => {
      const fresh = await upload('fresh')

      expect(await cleanUpImages(new Date())).toEqual({ images: 0, files: 0 })
      expect(await files()).toEqual([fresh.filename])
    })

    it('deletes old files that have no row, but not one that is still being uploaded', async () => {
      const kept = await upload('kept')
      await addPost({ title: 'N', summary: 'B', categoryIds: [], coverImageId: kept.id })
      await writeFile(path.join(mediaDir, 'left-over.webp'), 'x')
      await writeFile(path.join(mediaDir, 'uploading.webp'), 'x')
      const later = tomorrow()
      await utimes(path.join(mediaDir, 'uploading.webp'), later, later)

      expect(await cleanUpImages(later)).toEqual({ images: 0, files: 1 })
      expect(await files()).toEqual([kept.filename, 'uploading.webp'].sort())
    })

    it('does nothing when no image was ever uploaded', async () => {
      expect(await cleanUpImages(tomorrow())).toEqual({ images: 0, files: 0 })
    })
  })
})
