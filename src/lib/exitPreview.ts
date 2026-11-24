'use server'

import { draftMode } from 'next/headers'

/** Turns Draft Mode off. Deleting its cookie in a server action redraws the page as readers see it. */
export async function exitPreview() {
  ;(await draftMode()).disable()
}
