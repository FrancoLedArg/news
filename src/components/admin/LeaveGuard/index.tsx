'use client'

import { createContext, type ReactNode, use, useEffect, useRef, useState } from 'react'

import { Dialog } from '@/components/admin/Dialog'

/** What the open form registered: optionally a save to run instead of asking (the post form). */
type Guard = { beforeLeave?: () => Promise<boolean> }

const LeaveGuardContext = createContext<{
  guardRef: { current: Guard | null }
  ask: (leave: () => void) => void
  asking: boolean
}>({ guardRef: { current: null }, ask: () => {}, asking: false })

/** Covers links through AdminLink, the ad drawer, reload and closing the tab; not Back and Forward. */
export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  // shortcut: one guarded form per page; a second one overwrites it. Use a Set of guards when a page needs two.
  const guardRef = useRef<Guard | null>(null)
  // What "Salir" does: follow a link, or close the ad drawer.
  const [leave, setLeave] = useState<(() => void) | null>(null)

  return (
    <LeaveGuardContext
      value={{ guardRef, ask: (then) => setLeave(() => then), asking: leave !== null }}
    >
      {children}
      <Dialog
        open={leave !== null}
        onClose={() => setLeave(null)}
        title="Hay cambios sin guardar. ¿Salir igual?"
        description="Los cambios que no guardó se pierden."
        alert
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setLeave(null)}>
              Quedarse
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                guardRef.current = null
                leave?.()
                setLeave(null)
              }}
            >
              Salir
            </button>
          </>
        }
      />
    </LeaveGuardContext>
  )
}

/**
 * Call from a form: while `unsaved`, leaving asks first and the browser warns on reload or closing the tab. With
 * `beforeLeave`, leaving runs it instead of asking, and goes on only when it resolves true.
 */
export function useLeaveGuard(unsaved: boolean, beforeLeave?: () => Promise<boolean>) {
  const { guardRef } = use(LeaveGuardContext)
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

/**
 * `stopLeave(leave)`: false when nothing is unsaved; otherwise asks first (or runs the form's save), calls `leave`
 * once that allows it, and returns true. `asking` is true while the box is open.
 */
export function useConfirmLeave() {
  const { guardRef, ask, asking } = use(LeaveGuardContext)
  const stopLeave = (leave: () => void) => {
    const guard = guardRef.current
    if (!guard) return false
    if (!guard.beforeLeave) ask(leave)
    else
      void guard.beforeLeave().then((saved) => {
        if (!saved) return
        guardRef.current = null
        leave()
      })
    return true
  }
  const confirmLeave = (leave: () => void) => {
    if (!stopLeave(leave)) leave()
  }
  return { stopLeave, confirmLeave, asking }
}
