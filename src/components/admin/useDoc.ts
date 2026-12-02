'use client'
import { useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

/** One document from the REST API with the staff's login, read again when the id changes. */
export function useDoc<T>(collection: string, id: unknown) {
  const { api } = useConfig().config.routes
  const url =
    typeof id === 'number' || typeof id === 'string' ? `${api}/${collection}/${id}?depth=0` : null
  const [loaded, setLoaded] = useState<{ url: string; doc: T | null } | null>(null)
  useEffect(() => {
    if (!url) return
    let current = true
    fetch(url, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((doc) => current && setLoaded({ url, doc }))
    return () => {
      current = false
    }
  }, [url])
  // Until the new one arrives, a changed id shows nothing rather than the old document.
  return loaded && loaded.url === url ? loaded.doc : null
}
