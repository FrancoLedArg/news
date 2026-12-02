import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload
const staff = { name: 'Staff int', email: 'int-staff@example.com', password: 'int-test-password' }
const other = {
  name: 'Otra int',
  email: 'int-staff-other@example.com',
  password: 'int-test-password',
}
const writerEmail = 'int-staff-writer@example.com'
const ours = { email: { in: [staff.email, other.email, writerEmail] } }
const postTitle = 'Nota de staff int'
let me: number
let otherId: number
// Requests as the logged-in staff member, with access rules on.
const asMe = () => ({ overrideAccess: false, user: { collection: 'staff', id: me } as never })

describe('Staff', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'posts', where: { title: { equals: postTitle } } })
    await payload.delete({ collection: 'staff', where: ours })
    me = (await payload.create({ collection: 'staff', data: staff })).id
    otherId = (await payload.create({ collection: 'staff', data: other })).id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'staff', where: ours })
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

  it('gives new staff access', async () => {
    expect((await payload.findByID({ collection: 'staff', id: otherId })).access).toBe(true)
  })

  it('lets staff turn off someone else’s access, never their own', async () => {
    const self = await payload.update({
      collection: 'staff',
      id: me,
      data: { access: false },
      ...asMe(),
    })
    expect(self.access).toBe(true)
    const them = await payload.update({
      collection: 'staff',
      id: otherId,
      data: { access: false },
      ...asMe(),
    })
    expect(them.access).toBe(false)
    await payload.update({ collection: 'staff', id: otherId, data: { access: true } })
  })

  it('refuses login while access is off', async () => {
    await payload.update({ collection: 'staff', id: otherId, data: { access: false } })
    await expect(payload.login({ collection: 'staff', data: other })).rejects.toThrow()
    await payload.update({ collection: 'staff', id: otherId, data: { access: true } })
    expect((await payload.login({ collection: 'staff', data: other })).token).toBeTruthy()
  })

  it('never lets staff delete their own account', async () => {
    await expect(payload.delete({ collection: 'staff', id: me, ...asMe() })).rejects.toThrow()
    expect(await payload.findByID({ collection: 'staff', id: me })).toBeTruthy()
  })

  it('refuses to delete a staff member who has posts, one by one or several at once', async () => {
    const writer = await payload.create({
      collection: 'staff',
      data: { name: 'Con notas int', email: writerEmail, password: 'int-test-password' },
    })
    const post = await payload.create({
      collection: 'posts',
      data: { title: postTitle },
      draft: true,
      user: { collection: 'staff', id: writer.id } as never,
    })
    await expect(
      payload.delete({ collection: 'staff', id: writer.id, ...asMe() }),
    ).rejects.toThrow()
    const bulk = await payload.delete({
      collection: 'staff',
      where: { id: { equals: writer.id } },
      ...asMe(),
    })
    expect(bulk.errors).toHaveLength(1)
    expect(await payload.findByID({ collection: 'staff', id: writer.id })).toBeTruthy()

    await payload.delete({ collection: 'posts', id: post.id })
    await payload.delete({ collection: 'staff', id: writer.id, ...asMe() })
    await expect(payload.findByID({ collection: 'staff', id: writer.id })).rejects.toThrow()
  })
})
