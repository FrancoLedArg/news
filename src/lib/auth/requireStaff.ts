import { forbidden, redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { cache } from 'react'

import { auth } from '.'
import type { Permissions, Role } from './permissions'

/** The logged-in staff member's session, or null. Read once per request. */
export const staffSession = cache(async () => auth.api.getSession({ headers: await headers() }))

/**
 * The gate of every admin page and action (#167): first the login, then the permission. Not logged in → the login
 * screen, coming back here after; logged in without the permission → the "no permission" screen (forbidden.tsx).
 * Returns the session.
 */
export async function requireStaff(permissions?: Permissions) {
  const session = await staffSession()
  if (!session) {
    // The admin path the person asked for, set by src/proxy.ts.
    const path = (await headers()).get('x-admin-path')
    redirect(
      path && path !== '/' ? `/ingresar?${new URLSearchParams({ redirect: path })}` : '/ingresar',
    )
  }
  if (permissions && Object.keys(permissions).length > 0) {
    const { success } = await auth.api.userHasPermission({
      body: {
        userId: session.user.id,
        role: (session.user.role ?? undefined) as Role | undefined,
        permissions,
      },
    })
    if (!success) forbidden()
  }
  return session
}
