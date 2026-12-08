import { asc, count, eq } from 'drizzle-orm'

import { env } from '@/config/env'
import { auth } from '@/lib/auth'
import type { Role } from '@/lib/auth/permissions'
import { db } from '@/lib/db'
import { posts, user } from '@/lib/db/schema'
import { refreshSite } from '@/utils/refreshSite'
import { Refused } from '@/utils/refused'
import { emailTakenMessage } from '@/utils/staffForm'

/** Every staff member, oldest first, for the Staff list. shortcut: no pages, staff are a handful (#152). */
export function readStaff() {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
    })
    .from(user)
    .orderBy(asc(user.id))
}

/**
 * Adds a staff member through Better Auth, so its rules and defaults apply. No checks: the seed and tests use it;
 * the Staff screen saves through saveStaff. `banned` = Acceso off.
 */
export async function addStaff(staff: {
  name: string
  email: string
  role?: Role
  banned?: boolean
}) {
  const { user: added } = await auth.api.createUser({
    body: {
      name: staff.name,
      email: staff.email,
      role: staff.role ?? 'guest',
      data: { banned: staff.banned ?? false, emailVerified: true },
    },
  })
  refreshSite()
  return added
}

/**
 * An empty database has no staff, and the email login has no sign-up: FIRST_STAFF_EMAIL becomes the first person,
 * an admin, so someone can log in (#167). Runs at app start.
 */
export async function addFirstStaff(email = env.FIRST_STAFF_EMAIL) {
  if (!email) return
  const [{ staff }] = await db.select({ staff: count() }).from(user)
  if (staff === 0) await addStaff({ name: email.split('@')[0]!, email, role: 'admin' })
}

/** One staff member for their page, with how many posts they sign (Papelera included), or null. */
export async function staffMember(id: number) {
  const [found] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      updatedAt: user.updatedAt,
    })
    .from(user)
    .where(eq(user.id, id))
  if (!found) return null
  const [{ signed }] = await db
    .select({ signed: count() })
    .from(posts)
    .where(eq(posts.authorId, id))
  return { ...found, banned: Boolean(found.banned), posts: signed }
}

/**
 * Saves the Staff form and Mi cuenta (#181): a new person (no `id`) joins as a guest with access; otherwise their
 * name and email change. Refused (`emailTakenMessage`) when someone else has that email.
 */
export async function saveStaff(staff: { id?: number; name: string; email: string }) {
  const name = staff.name.trim()
  // Better Auth looks emails up in lower case.
  const email = staff.email.trim().toLowerCase()
  // shortcut: writes through Better Auth's internalAdapter so tests need no admin session; switch to auth.api.* (banUser,
  // setRole, removeUser, adminUpdateUser) if a Better Auth update changes what it writes.
  const { internalAdapter } = await auth.$context
  const owner = await internalAdapter.findUserByEmail(email)
  if (owner && Number(owner.user.id) !== staff.id) throw new Refused(emailTakenMessage)

  let id = staff.id
  if (id !== undefined) {
    await internalAdapter.updateUser(String(id), { name, email })
    refreshSite()
  } else id = Number((await addStaff({ name, email })).id)
  return { id }
}

// Nobody blocks themselves, changes their own role or deletes themselves, so there is always an admin (#167). The
// screens hide these buttons on your own page; this is the guard behind them.
function notYourself(by: number, id: number) {
  if (by === id) throw new Refused('No puede cambiar su propio acceso, rol ni cuenta.')
}

/**
 * Acceso on or off (#167): off = Better Auth's ban, with no end date. It logs the person out, and the login refuses
 * them. `by` is the staff member making the change.
 */
export async function setStaffAccess(by: number, id: number, on: boolean) {
  notYourself(by, id)
  const { internalAdapter } = await auth.$context
  // What Better Auth's banUser and unbanUser write.
  await internalAdapter.updateUser(String(id), { banned: !on, banReason: null, banExpires: null })
  if (!on) await internalAdapter.deleteUserSessions(String(id))
  refreshSite()
}

/** Administrador or Invitado. Counts on the person's next click (no cookie cache, #167). */
export async function setStaffRole(by: number, id: number, role: Role) {
  notYourself(by, id)
  await (await auth.$context).internalAdapter.updateUser(String(id), { role })
  refreshSite()
}

/** Deletes a person and their logins, for good. A person who signs posts can't be deleted: take their access. */
export async function deleteStaff(by: number, id: number) {
  notYourself(by, id)
  const found = await staffMember(id)
  if (found && found.posts > 0) throw new Refused('Tiene notas con su firma: no se puede eliminar.')
  await (await auth.$context).internalAdapter.deleteUser(String(id))
  refreshSite()
}
