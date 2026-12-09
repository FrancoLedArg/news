import { expect, test } from '@playwright/test'

import { emptyDatabase } from '../helpers/db'

const secret = process.env.REFRESH_SECRET ?? ''

test.describe('The nightly image clean-up (/internal/clean-images, #168)', () => {
  test('refuses a call without the secret, or with a wrong one', async ({ request }) => {
    for (const authorization of [undefined, 'Bearer otro', `Bearer ${secret}x`, secret]) {
      const response = await request.post('/internal/clean-images', {
        headers: authorization ? { authorization } : {},
      })
      expect(response.status()).toBe(401)
    }
  })

  test('with the secret, answers how many images and files it deleted', async ({ request }) => {
    test.skip(!secret, 'REFRESH_SECRET is not set in .env')
    await emptyDatabase()
    const response = await request.post('/internal/clean-images', {
      headers: { authorization: `Bearer ${secret}` },
    })
    expect(response.status()).toBe(200)
    expect(await response.json()).toEqual({ images: 0, files: expect.any(Number) })
  })
})
