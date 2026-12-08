/**
 * Applies the database migrations when the server starts (#166), then lets FIRST_STAFF_EMAIL in (#167). Next.js awaits this before serving, so a failed
 * migration stops the server instead of letting it run on an old schema.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  const { env } = await import('@/config/env')
  const { migrateDatabase } = await import('@/lib/db/migrate')
  await migrateDatabase(env.DATABASE_URL)
  const { addFirstStaff } = await import('@/utils/db/staff')
  await addFirstStaff()
}
