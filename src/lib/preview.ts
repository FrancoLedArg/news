import config from '@payload-config'
import { draftMode, headers } from 'next/headers'
import { getPayload } from 'payload'
import { cache } from 'react'

/** True when the request carries a staff login, whatever way staff logged in. */
export async function isStaff(requestHeaders: Headers) {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: requestHeaders })
  return user?.collection === 'staff'
}

/**
 * True when this request is in Next.js Draft Mode and comes from logged-in staff. Every preview page checks the
 * login again, so logging out of the admin ends the preview. Readers' pages never read headers, so they stay cached.
 */
export const isPreviewing = cache(
  async () => (await draftMode()).isEnabled && isStaff(await headers()),
)
