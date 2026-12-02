import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload
let asStaff: { overrideAccess: false; user: never }
const staff = {
  name: 'Datos int',
  email: 'int-site-data@example.com',
  password: 'int-test-password',
}
const byEmail = { email: { equals: staff.email } }

const saveSocial = (social: Record<string, string | null>) =>
  payload.updateGlobal({ slug: 'readings', data: { social }, ...asStaff })

describe('Datos del sitio', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'staff', where: byEmail })
    const { id } = await payload.create({ collection: 'staff', data: staff })
    asStaff = { overrideAccess: false, user: { collection: 'staff', id } as never }
  })

  afterAll(async () => {
    await payload.updateGlobal({
      slug: 'readings',
      data: { social: { youtube: null, instagram: null, facebook: null } },
    })
    await payload.delete({ collection: 'staff', where: byEmail })
  })

  it('saves each network’s link, and leaves empty ones empty', async () => {
    const saved = await saveSocial({
      youtube: 'https://www.youtube.com/@botica',
      instagram: 'https://instagram.com/botica.sde',
      facebook: '',
    })
    expect(saved.social).toMatchObject({
      youtube: 'https://www.youtube.com/@botica',
      instagram: 'https://instagram.com/botica.sde',
    })
    expect(saved.social?.facebook || null).toBeNull()
    await expect(saveSocial({ youtube: 'https://youtu.be/abc123' })).resolves.toBeTruthy()
  })

  it('refuses a link to another site in each network’s field', async () => {
    await expect(saveSocial({ youtube: 'https://www.instagram.com/botica' })).rejects.toThrow()
    await expect(saveSocial({ instagram: 'https://notinstagram.com/botica' })).rejects.toThrow()
    await expect(
      saveSocial({ facebook: 'https://facebook.com.evil.example/botica' }),
    ).rejects.toThrow()
    await expect(saveSocial({ facebook: 'facebook.com/botica' })).rejects.toThrow()
    await expect(
      saveSocial({ facebook: 'javascript://facebook.com/%0aalert(1)' }),
    ).rejects.toThrow()
  })

  it('keeps the weather and dollar readings read-only for staff, while the refresh still writes them', async () => {
    await payload.updateGlobal({ slug: 'readings', data: { weather: { temperature: 20 } } })
    const saved = await payload.updateGlobal({
      slug: 'readings',
      data: { weather: { temperature: 99 } },
      ...asStaff,
    })
    expect(saved.weather?.temperature).toBe(20)
  })
})
