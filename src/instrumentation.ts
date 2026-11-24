/**
 * Starts Payload when the production server boots, so `prodMigrations` updates the schema before
 * the first request (#55). Next.js awaits this before serving, so a failed migration stops the
 * server instead of letting it run on an old schema.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  const { getPayload } = await import('payload')
  const { default: config } = await import('@payload-config')
  await getPayload({ config })
}
