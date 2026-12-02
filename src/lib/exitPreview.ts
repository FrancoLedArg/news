'use server'

import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'

/** Turns Draft Mode off. Deleting its cookie in a server action redraws the page as readers see it. */
export async function exitPreview() {
  ;(await draftMode()).disable()
}

/** The preview bar's "Salir": preview off, then Home as readers see it (#108). A draft's own page would be a 404. */
export async function leavePreview() {
  ;(await draftMode()).disable()
  redirect('/')
}
