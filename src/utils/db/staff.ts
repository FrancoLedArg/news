import { asc, count } from 'drizzle-orm'

import { env } from '@/config/env'
import { auth } from '@/lib/auth'
import type { Role } from '@/lib/auth/permissions'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'

/** Every staff member, oldest first. shortcut: no search or pages yet; ticket 9 (#181) shapes it for its list. */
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
 * Adds a staff member through Better Auth, so its rules and defaults apply. shortcut: no checks (unique email is the
 * database's); ticket 9 (#181) adds the Staff screen's rules here. `banned` = Acceso off.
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
