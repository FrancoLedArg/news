import { createAccessControl } from 'better-auth/plugins/access'
import { defaultStatements } from 'better-auth/plugins/admin/access'

/**
 * Every staff permission, in one place (#167). `requireStaff` checks them on each admin page and action, and the
 * menu reads them to hide what a role cannot open. Safe to import in the browser.
 */
const statement = {
  // Better Auth's own: `user` is Staff, `session` their logins.
  ...defaultStatements,
  post: ['create', 'edit', 'publish', 'trash', 'delete'],
  category: ['create', 'edit', 'delete'],
  // Publicidad (ads).
  block: ['manage'],
  // Datos del sitio.
  siteData: ['manage'],
  stats: ['see'],
} as const

export const ac = createAccessControl(statement)

export const roles = {
  admin: ac.newRole({
    post: ['create', 'edit', 'publish', 'trash', 'delete'],
    category: ['create', 'edit', 'delete'],
    block: ['manage'],
    siteData: ['manage'],
    stats: ['see'],
    // Better Auth's admin list, without impersonate and set-password (#167).
    user: ['create', 'list', 'set-role', 'ban', 'delete', 'set-email', 'get', 'update'],
    session: ['list', 'revoke', 'delete'],
  }),
  // Writes and publishes; creates categories only from the post form; reads the statistics.
  guest: ac.newRole({
    post: ['create', 'edit', 'publish', 'trash'],
    category: ['create'],
    stats: ['see'],
  }),
}

export type Role = keyof typeof roles

/** What a page or action needs, e.g. `{ block: ['manage'] }`. */
export type Permissions = { [K in keyof typeof statement]?: (typeof statement)[K][number][] }

/** True when `role` has every permission asked for. Unknown or missing roles have none. */
export const can = (role: string | null | undefined, permissions: Permissions) =>
  Boolean(role && role in roles && roles[role as Role].authorize(permissions).success)

/** On screen (#167). */
export const roleNames: Record<Role, string> = { admin: 'Administrador', guest: 'Invitado' }
