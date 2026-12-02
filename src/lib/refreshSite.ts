import { revalidatePath } from 'next/cache'
import type { CollectionBeforeOperationHook, PayloadRequest } from 'payload'

/**
 * Payload beforeOperation hook for collections with drafts: notes whether this update is a draft save
 * (autosave or "Guardar borrador"), which Payload does not pass to afterChange.
 */
export const noteDraftSave: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'update') req.context.draftSave = Boolean(args.draft)
}

/**
 * Payload hook: every cached public page shows posts or categories, so any save or delete refreshes them all
 * (ADR 0003). A failed refresh is logged and never fails the save.
 */
export function refreshSite({
  doc,
  operation,
  req,
}: {
  doc?: { _status?: string | null }
  operation?: string
  req: PayloadRequest
}) {
  // A new draft, or a draft save Payload keeps in the versions table only, changes nothing readers see (#126).
  // Unpublishing is a non-draft save, so it still refreshes.
  if (doc?._status === 'draft' && (operation === 'create' || req.context.draftSave)) return
  // Outside Next.js (tests, scripts) there are no cached pages here, and revalidatePath could only throw.
  if (!process.env.NEXT_RUNTIME) return
  try {
    revalidatePath('/', 'layout')
  } catch (error) {
    // shortcut: a failed refresh only reaches the server log, report it to Sentry once that is set up (ADR 0003).
    req.payload.logger.error({ err: error }, 'Could not refresh the cached public pages')
  }
}
