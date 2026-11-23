import { revalidatePath } from 'next/cache'
import type { PayloadRequest } from 'payload'

/**
 * Payload hook: every cached public page shows posts or categories, so any save or delete refreshes them all
 * (ADR 0003). revalidatePath throws outside a Next.js request (scripts, tests): logged, never fails the save.
 */
export function refreshSite({ req }: { req: PayloadRequest }) {
  try {
    revalidatePath('/', 'layout')
  } catch (error) {
    req.payload.logger.error({ err: error }, 'Could not refresh the cached public pages')
  }
}
