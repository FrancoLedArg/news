'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ComponentProps } from 'react'

import { useConfirmLeave } from '@/components/admin/LeaveGuard'

/** Next.js's Link, stopped while a form has unsaved changes. */
export function AdminLink({
  href,
  onNavigate,
  ...props
}: ComponentProps<typeof Link> & { href: string }) {
  const { stopLeave } = useConfirmLeave()
  const router = useRouter()
  const { replace, scroll, transitionTypes } = props
  return (
    <Link
      href={href}
      {...props}
      onNavigate={(event) => {
        let cancelled = false
        onNavigate?.({
          preventDefault: () => {
            cancelled = true
            event.preventDefault()
          },
        })
        if (cancelled) return
        const go = () => (replace ? router.replace : router.push)(href, { scroll, transitionTypes })
        // Blocking navigation, as in Next.js's Link docs.
        if (stopLeave(go)) event.preventDefault()
      }}
    />
  )
}
