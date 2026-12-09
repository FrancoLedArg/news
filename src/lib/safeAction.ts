import { createSafeActionClient } from 'next-safe-action'
import * as z from 'zod'

import { requireStaff } from '@/lib/auth/requireStaff'
import type { Permissions } from '@/lib/auth/permissions'
import { failedMessage, Refused } from '@/utils/refused'

/**
 * Every admin server action starts here (#167): its `.metadata({ permission })` says what it needs, and the one
 * middleware below checks the login and that permission before the action runs. `ctx.session` is the staff member.
 *
 *   staffAction.metadata({ permission: { post: ['trash'] } }).inputSchema(…).action(async ({ parsedInput, ctx }) => …)
 */
export const staffAction = createSafeActionClient({
  defineMetadataSchema: () =>
    z.object({
      // `{}` = any logged-in staff member.
      permission: z.custom<Permissions>((value) => typeof value === 'object' && value !== null),
    }),
  handleServerError(error) {
    // A broken rule says why, in Spanish (#170); anything else stays in the server log.
    if (error instanceof Refused) return error.message
    console.error('Admin action failed', error)
    return failedMessage
  },
}).use(async ({ next, metadata }) => {
  // Not logged in → redirect to the login; no permission → forbidden. next-safe-action passes both on to Next.js.
  const session = await requireStaff(metadata.permission)
  return next({ ctx: { session } })
})
