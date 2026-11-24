'use client'

import { useEffect } from 'react'

import { exitPreview } from '@/lib/exitPreview'

/** Removes a leftover preview cookie once staff have logged out. Server pages can't delete cookies themselves. */
export function EndPreview() {
  useEffect(() => {
    exitPreview()
  }, [])
  return null
}
