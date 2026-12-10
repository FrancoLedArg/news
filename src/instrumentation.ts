/**
 * Applies the database migrations when the server starts (#166), then lets FIRST_STAFF_EMAIL in (#167). Next.js awaits this before serving, so a failed
 * migration stops the server instead of letting it run on an old schema.
 */
export async function register() {
  // eslint-disable-next-line no-restricted-properties -- Next's own runtime value, read before env.ts may load
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  // eslint-disable-next-line no-restricted-properties -- Next's own build phase, not a setting
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  const { env } = await import('@/config/env')
  // Logins, the login email's link and share links use SITE_URL; the login email needs its sender. Stop at start
  // rather than run with localhost links or send mail from nobody (builds and dev may leave both out).
  // eslint-disable-next-line no-restricted-properties -- env.SITE_URL already holds its default; this asks whether it was set
  if (env.NODE_ENV === 'production' && !process.env.SITE_URL)
    throw new Error('SITE_URL must be set in production')
  if (env.RESEND_API_KEY && !env.EMAIL_FROM_ADDRESS)
    throw new Error('EMAIL_FROM_ADDRESS must be set when RESEND_API_KEY is')
  const { migrateDatabase } = await import('@/lib/db/migrate')
  await migrateDatabase(env.DATABASE_URL)
  const { addFirstStaff } = await import('@/utils/db/staff')
  await addFirstStaff()
}
