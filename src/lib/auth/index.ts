import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import { admin, emailOTP } from 'better-auth/plugins'

import { env } from '@/config/env'
import { db } from '@/lib/db'
import { adminUrl } from '@/utils/adminUrl'

import { codeMinutes, sendLoginEmail } from './loginEmail'
import { ac, roles } from './permissions'

/**
 * Staff log in with an emailed link or code, and have one of two roles (ADR 0017, #167). Its tables are written by
 * the Better Auth CLI into src/lib/db/authSchema.ts; change them only through this config.
 */
export const auth = betterAuth({
  // The login lives only on the admin's address (ADR 0018), so its cookie never reaches the public site.
  baseURL: adminUrl(env.SITE_URL),
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: 'pg' }),
  advanced: { database: { generateId: 'serial' } },
  emailAndPassword: { enabled: false },
  // A working day, never extended, so a shared computer doesn't stay logged in overnight. No cookie cache, so a
  // block or a role change counts on the person's next click.
  session: { expiresIn: 12 * 60 * 60, disableSessionRefresh: true },
  plugins: [
    emailOTP({
      disableSignUp: true,
      expiresIn: codeMinutes * 60,
      storeOTP: 'hashed',
      sendVerificationOTP: async ({ email, otp, type }, ctx) => {
        // Only login codes: the other code types are unused here.
        if (type !== 'sign-in' || !ctx) return
        const found = await ctx.context.internalAdapter.findUserByEmail(email)
        // Unknown addresses never get here (no sign-up). Blocked staff get no email either, and the same screen.
        if (!found || (found.user as { banned?: boolean | null }).banned) return
        await sendLoginEmail(email, otp)
      },
    }),
    admin({
      ac,
      roles,
      defaultRole: 'guest',
      adminRoles: ['admin'],
      bannedUserMessage: 'Esta cuenta no tiene acceso al panel.',
    }),
    // Last, so server actions (Salir) can set and clear the login cookie.
    nextCookies(),
  ],
})

export type Session = typeof auth.$Infer.Session
