'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'

import { Dialog } from '@/components/admin/Dialog'

/** What the open form registered: unsaved changes, and optionally a save to run before leaving (the post form). */
type Guard = { beforeLeave?: () => Promise<boolean> }

const LeaveGuardContext = createContext<{
  guardRef: { current: Guard | null }
  ask: (href: string) => void
}>({ guardRef: { current: null }, ask: () => {} })

/**
 * Watches for leaving with unsaved changes (#170). Wraps the admin's pages (the panel layout). Only mistakes inside
 * the app are covered: links through AdminLink, plus reload and closing the tab. Back and Forward are not.
 */
export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const guardRef = useRef<Guard | null>(null)
  const [leavingTo, setLeavingTo] = useState<string | null>(null)
  const router = useRouter()

  return (
    <LeaveGuardContext.Provider value={{ guardRef, ask: setLeavingTo }}>
      {children}
      <Dialog
        open={leavingTo !== null}
        onClose={() => setLeavingTo(null)}
        title="Hay cambios sin guardar. ¿Salir igual?"
        description="Los cambios que no guardó se pierden."
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setLeavingTo(null)}>
              Quedarse
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                guardRef.current = null
                router.push(leavingTo!)
                setLeavingTo(null)
              }}
            >
              Salir
            </button>
          </>
        }
      />
    </LeaveGuardContext.Provider>
  )
}

/**
 * Call from a form: while `unsaved` is true, AdminLink asks before leaving ("Hay cambios sin guardar. ¿Salir
 * igual?") and the browser warns on reload or closing the tab. With `beforeLeave` (the post form's save), links run
 * it instead of asking, and leave only when it resolves true.
 */
export function useLeaveGuard(unsaved: boolean, beforeLeave?: () => Promise<boolean>) {
  const { guardRef } = useContext(LeaveGuardContext)
  useEffect(() => {
    if (!unsaved) return
    guardRef.current = { beforeLeave }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => {
      guardRef.current = null
      window.removeEventListener('beforeunload', warn)
    }
  }, [unsaved, beforeLeave, guardRef])
}

/** Every link inside the admin (#170): Next.js's Link, stopped while a form has unsaved changes. */
export function AdminLink({
  href,
  onNavigate,
  ...props
}: ComponentProps<typeof Link> & { href: string }) {
  const { guardRef, ask } = useContext(LeaveGuardContext)
  const router = useRouter()
  return (
    <Link
      href={href}
      {...props}
      onNavigate={(event) => {
        onNavigate?.(event)
        const current = guardRef.current
        if (!current) return
        // Blocking navigation, as in Next.js's Link docs.
        event.preventDefault()
        if (!current.beforeLeave) return ask(href)
        void current.beforeLeave().then((saved) => {
          if (!saved) return
          guardRef.current = null
          router.push(href)
        })
      }}
    />
  )
}
