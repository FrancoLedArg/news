import { expect, test } from '@playwright/test'

const secret = process.env.REFRESH_SECRET ?? ''

test.describe('The timer’s refresh address (/internal/refresh, ADR 0013)', () => {
  test('refuses a call without the secret, or with a wrong one', async ({ request }) => {
    for (const authorization of [undefined, 'Bearer otro', `Bearer ${secret}x`, secret]) {
      const response = await request.post('/internal/refresh', {
        headers: authorization ? { authorization } : {},
      })
      expect(response.status()).toBe(401)
    }
  })

  test('with the secret, checks the weather and the dollar and answers which worked', async ({
    request,
  }) => {
    test.skip(!secret, 'REFRESH_SECRET is not set in .env')
    // It calls SMN and DolarApi for real; each may fail (no internet), the answer still comes.
    test.setTimeout(60_000)
    const response = await request.post('/internal/refresh', {
      headers: { authorization: `Bearer ${secret}` },
      timeout: 45_000,
    })
    expect(response.status()).toBe(200)
    expect(await response.json()).toEqual({
      weather: expect.any(Boolean),
      dollar: expect.any(Boolean),
    })
  })
})
