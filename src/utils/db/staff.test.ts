import { beforeEach, describe, expect, it } from 'vitest'

import { auth } from '@/lib/auth'
import { addPost } from '@/utils/db/posts'
import { emailTakenMessage } from '@/utils/staffForm'

import { emptyDatabase } from '../../../tests/helpers/db'

import {
  addStaff,
  deleteStaff,
  readStaff,
  saveStaff,
  setStaffAccess,
  setStaffRole,
  staffMember,
} from './staff'

// A login of `id`, as Better Auth keeps it.
const logIn = async (id: number) => (await auth.$context).internalAdapter.createSession(String(id))
const sessionsOf = async (id: number) =>
  (await auth.$context).internalAdapter.listSessions(String(id))

describe('staff (#181)', () => {
  beforeEach(emptyDatabase)

  const two = async () => {
    const admin = await addStaff({ name: 'Ana', email: 'ana@botica.test', role: 'admin' })
    const guest = await addStaff({ name: 'Gus', email: 'gus@botica.test' })
    return { admin: Number(admin.id), guest: Number(guest.id) }
  }

  it('adds a new person as a guest with access, and changes a name and email', async () => {
    const saved = await saveStaff({ name: ' Sol Díaz ', email: 'Sol@Botica.test' })

    expect(await staffMember(saved.id)).toMatchObject({
      name: 'Sol Díaz',
      email: 'sol@botica.test',
      role: 'guest',
      banned: false,
      posts: 0,
    })

    await saveStaff({ id: saved.id, name: 'Sol Paz', email: 'sol.paz@botica.test' })
    expect(await staffMember(saved.id)).toMatchObject({
      name: 'Sol Paz',
      email: 'sol.paz@botica.test',
    })
  })

  it('refuses an email another person has, in any letter case', async () => {
    const { guest } = await two()

    await expect(saveStaff({ name: 'Otra', email: 'ANA@botica.test' })).rejects.toThrow(
      emailTakenMessage,
    )
    await expect(saveStaff({ id: guest, name: 'Gus', email: 'ana@botica.test' })).rejects.toThrow(
      emailTakenMessage,
    )
    // Their own email is fine.
    expect(await saveStaff({ id: guest, name: 'Gustavo', email: 'gus@botica.test' })).toEqual({
      id: guest,
    })
  })

  it('takes access away (logging the person out) and gives it back', async () => {
    const { admin, guest } = await two()
    await logIn(guest)

    await setStaffAccess(admin, guest, false)
    expect((await staffMember(guest))?.banned).toBe(true)
    expect(await sessionsOf(guest)).toEqual([])

    await setStaffAccess(admin, guest, true)
    expect((await staffMember(guest))?.banned).toBe(false)
  })

  it('changes a role', async () => {
    const { admin, guest } = await two()

    await setStaffRole(admin, guest, 'admin')

    expect((await staffMember(guest))?.role).toBe('admin')
  })

  it('lets nobody block themselves, change their own role or delete themselves', async () => {
    const { admin } = await two()

    await expect(setStaffAccess(admin, admin, false)).rejects.toThrow()
    await expect(setStaffRole(admin, admin, 'guest')).rejects.toThrow()
    await expect(deleteStaff(admin, admin)).rejects.toThrow()
    expect(await staffMember(admin)).toMatchObject({ role: 'admin', banned: false })
  })

  it('deletes a person with no posts, with their logins', async () => {
    const { admin, guest } = await two()
    await logIn(guest)

    await deleteStaff(admin, guest)

    expect(await staffMember(guest)).toBeNull()
    expect(await sessionsOf(guest)).toEqual([])
    expect((await readStaff()).map((s) => s.name)).toEqual(['Ana'])
  })

  it('counts a person’s posts, Papelera included, and refuses to delete them', async () => {
    const { admin, guest } = await two()
    await addPost({ title: 'Una', summary: '', categoryIds: [], authorId: guest })
    await addPost({
      title: 'Otra',
      summary: '',
      categoryIds: [],
      authorId: guest,
      deletedAt: new Date(),
    })

    expect((await staffMember(guest))?.posts).toBe(2)
    await expect(deleteStaff(admin, guest)).rejects.toThrow()
    expect(await staffMember(guest)).not.toBeNull()
  })

  it('finds no one for an unknown id', async () => {
    expect(await staffMember(999)).toBeNull()
  })
})
