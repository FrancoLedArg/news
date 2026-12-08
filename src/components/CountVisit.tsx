'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { readerSource } from '@/utils/readerSource'

const key = 'reader-source'
// Storage can be off; the visit still counts.
const stored = () => {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

// Set on the first page of a load; moving inside the site without a reload keeps it.
let arrivedFrom: string | undefined

/** Where this tab's reader came from. A full reload from our own page reads it back from the tab's sessionStorage. */
function arrival() {
  const fromSite =
    URL.canParse(document.referrer) && new URL(document.referrer).host === location.host
  const source = fromSite
    ? (stored() ?? 'direct')
    : readerSource(document.referrer, location.search)
  try {
    sessionStorage.setItem(key, source)
  } catch {
    // Without storage, a full reload inside the site counts as Directo.
  }
  return source
}

/**
 * Reports this page view to the reader statistics (ADR 0010). Pages are cached and the same for everyone, so only
 * the browser can. Nothing identifies the reader: no cookie, and the tab keeps only where it came from.
 */
export function CountVisit({ post }: { post?: number }) {
  const path = usePathname()
  useEffect(() => {
    arrivedFrom ??= arrival()
    navigator.sendBeacon('/count', JSON.stringify({ post, source: arrivedFrom }))
  }, [post, path])
  return null
}
