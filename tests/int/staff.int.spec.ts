import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload
const staff = { name: 'Staff int', email: 'int-staff@example.com', password: 'int-test-password' }
const byEmail = { email: { equals: staff.email } }

describe('Staff', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'staff', where: byEmail })
    await payload.create({ collection: 'staff', data: staff })
  })

  afterAll(async () => {
    await payload.delete({ collection: 'staff', where: byEmail })
  })

  it('logs in with the right password', async () => {
    const result = await payload.login({ collection: 'staff', data: staff })
    expect(result.token).toBeTruthy()
  })

  it('refuses a wrong password', async () => {
    await expect(
      payload.login({ collection: 'staff', data: { ...staff, password: 'wrong-password' } }),
    ).rejects.toThrow()
  })

  it('refuses staff without a name', async () => {
    await expect(
      payload.create({
        collection: 'staff',
        data: { email: 'int-nameless@example.com', password: 'int-test-password' } as never,
      }),
    ).rejects.toThrow()
  })
})
