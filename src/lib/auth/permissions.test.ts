import { beforeEach, describe, expect, it } from 'vitest'

import { auth } from '@/lib/auth'
import { addFirstStaff, addStaff, readStaff } from '@/utils/db/staff'

import { emptyDatabase } from '../../../tests/helpers/db'

import { can, type Permissions } from './permissions'

// Better Auth's own check, on a person saved in the database (what requireStaff asks).
const allowed = async (userId: string, permissions: Permissions) =>
  (await auth.api.userHasPermission({ body: { userId, permissions } })).success

describe('staff permissions (#167)', () => {
  beforeEach(emptyDatabase)

  it('lets an admin do everything except impersonate and set passwords', async () => {
    const { id } = await addStaff({ name: 'Ana', email: 'ana@botica.test', role: 'admin' })

    for (const permissions of [
      { post: ['create', 'edit', 'publish', 'trash', 'delete'] },
      { category: ['create', 'edit', 'delete'] },
      { block: ['manage'] },
      { siteData: ['manage'] },
      { stats: ['see'] },
      { user: ['list', 'ban', 'set-role', 'delete', 'update'] },
    ] satisfies Permissions[])
      expect(await allowed(id, permissions), JSON.stringify(permissions)).toBe(true)

    expect(await allowed(id, { user: ['impersonate'] })).toBe(false)
    expect(await allowed(id, { user: ['set-password'] })).toBe(false)
  })

  it('lets a guest write, publish and trash posts, create categories and read the statistics', async () => {
    const { id } = await addStaff({ name: 'Gus', email: 'gus@botica.test' })

    expect(await allowed(id, { post: ['create', 'edit', 'publish', 'trash'] })).toBe(true)
    expect(await allowed(id, { category: ['create'] })).toBe(true)
    expect(await allowed(id, { stats: ['see'] })).toBe(true)
  })

  it('keeps a guest out of deleting posts for good, categories, Publicidad, Datos del sitio and Staff', async () => {
    const { id } = await addStaff({ name: 'Gus', email: 'gus@botica.test' })

    for (const permissions of [
      { post: ['delete'] },
      { category: ['edit'] },
      { category: ['delete'] },
      { block: ['manage'] },
      { siteData: ['manage'] },
      { user: ['list'] },
    ] satisfies Permissions[])
      expect(await allowed(id, permissions), JSON.stringify(permissions)).toBe(false)
  })

  it('makes new people guests', async () => {
    const added = await addStaff({ name: 'Gus', email: 'gus@botica.test' })

    expect(added.role).toBe('guest')
  })

  it('makes FIRST_STAFF_EMAIL an admin, only in an empty database', async () => {
    await addFirstStaff('jefa@botica.test')
    await addFirstStaff('otra@botica.test')

    expect((await readStaff()).map((s) => [s.email, s.role])).toEqual([
      ['jefa@botica.test', 'admin'],
    ])
  })

  it('reads the same rules for the menu, in the browser', () => {
    expect(can('admin', { block: ['manage'] })).toBe(true)
    expect(can('guest', { block: ['manage'] })).toBe(false)
    expect(can('guest', { stats: ['see'] })).toBe(true)
    expect(can(null, { stats: ['see'] })).toBe(false)
    expect(can('owner', { stats: ['see'] })).toBe(false)
  })
})
