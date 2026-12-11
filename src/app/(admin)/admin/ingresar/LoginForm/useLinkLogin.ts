'use client'

import { useEffect } from 'react'
import * as z from 'zod'

import { signIn } from './login'

const linkSchema = z.object({ email: z.string().min(1), code: z.string().min(1) })

/**
 * The emailed link opens /ingresar?enlace#email=…&code=… (ADR 0017): it logs in by itself and goes to `next`. The
 * code and `?enlace` leave the address bar at once. A refusal calls `onFailed`, which opens the code step with it.
 */
export function useLinkLogin(next: string, onFailed: (email: string, message: string) => void) {
  useEffect(() => {
    const link = linkSchema.safeParse(
      Object.fromEntries(new URLSearchParams(window.location.hash.slice(1))),
    )
    const address = new URL(window.location.href)
    const linking = address.searchParams.has('enlace')
    address.hash = ''
    address.searchParams.delete('enlace')
    if (!link.success) {
      // A link cut short (no code): reload as the plain email step.
      if (linking) window.location.replace(address)
      return
    }
    const { email, code } = link.data
    // The code leaves the address bar and the history at once.
    window.history.replaceState(null, '', address)
    void signIn(email, code).then((refused) =>
      refused ? onFailed(email, refused) : window.location.assign(next),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, [])
}
