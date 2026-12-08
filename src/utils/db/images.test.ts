import { beforeEach, describe, expect, it } from 'vitest'

import { addImage, imageUrl } from '@/utils/db/images'

import { emptyDatabase } from '../../../tests/helpers/db'

describe('Images', () => {
  beforeEach(emptyDatabase)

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
})
