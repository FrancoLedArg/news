'use client'

import { useSyncExternalStore } from 'react'

import { ageLabel } from '@/utils/ageLabel'

const minute = 60_000
const noUpdates = () => () => {}

/**
 * Hydrates with the server's text, then re-renders with the browser's clock: a cached page can be up to 30 minutes
 * old (ADR 0013).
 */
export function FreshAge({ published, now }: { published: string; now: string }) {
  const browserMinute = useSyncExternalStore(
    noUpdates,
    // To the nearest minute: a stable snapshot, at most 30 s off.
    () => Math.round(Date.now() / minute),
    () => null,
  )
  const at = browserMinute === null ? new Date(now) : new Date(browserMinute * minute)
  const { text, fresh } = ageLabel(new Date(published), at)
  return (
    <time dateTime={published} className="inline-flex items-center text-meta text-muted">
      {fresh && <span aria-hidden className="mr-1.5 size-[7px] bg-hot" />}
      {text}
    </time>
  )
}
