import { revalidatePath } from 'next/cache'

/**
 * Marks every cached public page old after a save (ADR 0003): each one rebuilds on its next visit. The write
 * functions in src/utils/db/ call it after they write, except draft saves (#166).
 */
export function refreshSite() {
  // Outside Next.js (tests, scripts) there are no cached pages here, and revalidatePath could only throw.
  if (!process.env.NEXT_RUNTIME) return
  try {
    revalidatePath('/', 'layout')
  } catch (error) {
    // shortcut: a failed refresh only reaches the server log, report it to Sentry once that is set up (ADR 0003).
    console.error('Could not refresh the cached public pages', error)
  }
}
