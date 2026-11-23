import { test, expect } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { testImageFile } from '../helpers/testImage'

const alt = `Imagen e2e acceso ${Date.now()}`

test.describe('Images', () => {
  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'images', where: { alt: { equals: alt } } })
  })

  // Photos for unpublished posts must not be listed to anyone outside the newsroom.
  test('readers load image files but cannot list or look up images', async ({ request }) => {
    const payload = await getPayload({ config })
    const image = await payload.create({
      collection: 'images',
      data: { alt },
      file: await testImageFile({ width: 800, height: 600 }),
    })

    expect((await request.get('/api/images')).status()).toBe(403)
    expect((await request.get(`/api/images/${image.id}`)).status()).toBe(403)

    for (const url of [image.url, image.sizes?.card?.url]) {
      const file = await request.get(url!)
      expect(file.status()).toBe(200)
      expect(file.headers()['content-type']).toMatch(/^image\//)
    }
  })
})
