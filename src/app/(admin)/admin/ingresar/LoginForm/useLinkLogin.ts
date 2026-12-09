'use client'

import { useEffect } from 'react'

import { signIn } from './login'

/**
 * The emailed link opens /ingresar#email=…&code=… (ADR 0017): it logs in by itself and goes to `next`. The code
 * leaves the address bar at once. A refusal calls `onFailed`, which opens the code step with it.
 */
export function useLinkLogin(next: string, onFailed: (email: string, message: string) => void) {
  useEffect(() => {
    const link = new URLSearchParams(window.location.hash.slice(1))
    const [email, code] = [link.get('email'), link.get('code')]
    if (!email || !code) return
    // The code leaves the address bar and the history at once.
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    void signIn(email, code).then((refused) =>
      refused ? onFailed(email, refused) : window.location.assign(next),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, [])
}
