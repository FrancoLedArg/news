import { revalidatePath } from 'next/cache'
import type { PayloadRequest } from 'payload'

/**
 * Payload hook: every cached public page shows posts or categories, so any save or delete refreshes them all
 * (ADR 0003). A failed refresh is logged and never fails the save.
 */
export function refreshSite({ req }: { req: PayloadRequest }) {
  // Outside Next.js (tests, scripts) there are no cached pages here, and revalidatePath could only throw.
  if (!process.env.NEXT_RUNTIME) return
  try {
    revalidatePath('/', 'layout')
  } catch (error) {
    // shortcut: a failed refresh only reaches the server log, report it to Sentry once that is set up (ADR 0003).
    req.payload.logger.error({ err: error }, 'Could not refresh the cached public pages')
  }
}
