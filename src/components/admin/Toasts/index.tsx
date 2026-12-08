'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { Alert02Icon, Cancel01Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react'

/** A short message after an action (#170): "Cambios guardados", or "Nota enviada a la Papelera" with Deshacer. */
export type Toast = {
  message: string
  /** `error` for a failed server action ("No se pudo guardar. Intente de nuevo."). */
  tone?: 'done' | 'error'
  /** One button next to the message, e.g. `{ label: 'Deshacer', onClick: restore }`. */
  action?: { label: string; onClick: () => void }
}

type Shown = Toast & { id: number }

// Bottom right, about 4 seconds, at most 3 at once (#170).
const duration = 4000
const maxShown = 3
const row = 56
const spring = { type: 'spring' as const, bounce: 0, duration: 0.35 }

const ToastContext = createContext<(toast: Toast) => void>(() => {})

/** Shows a toast: `const toast = useToast(); toast({ message: 'Cambios guardados' })`. */
export const useToast = () => useContext(ToastContext)

let lastId = 0

/** The toast stack from React Bits Pro's notifications-2. Wraps the admin's pages (the panel layout). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Shown[]>([])
  // Hover or focus spreads the stack and pauses the timers, so a Deshacer is never missed.
  const [expanded, setExpanded] = useState(false)
  const reduce = useReducedMotion()

  const dismiss = useCallback(
    (id: number) => setToasts((all) => all.filter((t) => t.id !== id)),
    [],
  )
  const show = useCallback(
    (toast: Toast) => setToasts((all) => [{ ...toast, id: ++lastId }, ...all].slice(0, maxShown)),
    [],
  )

  return (
    <ToastContext.Provider value={show}>
      {children}
      <section
        aria-live="polite"
        aria-label="Avisos"
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        onFocus={() => setExpanded(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setExpanded(false)
        }}
        style={{ height: row }}
        className="pointer-events-none fixed right-5 bottom-5 left-5 z-50 sm:left-auto sm:w-[360px]"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t, i) => (
            <motion.div
              key={t.id}
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{
                opacity: 1,
                y: expanded ? -i * (row + 8) : -i * 10,
                scale: expanded ? 1 : 1 - i * 0.04,
              }}
              exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.12 } }}
              transition={reduce ? { duration: 0 } : spring}
              style={{ zIndex: 50 - i, height: row }}
              className="pointer-events-auto absolute inset-x-0 bottom-0 origin-bottom"
            >
              <ToastRow toast={t} paused={expanded} onDismiss={dismiss} />
            </motion.div>
          ))}
        </AnimatePresence>
      </section>
    </ToastContext.Provider>
  )
}

function ToastRow({
  toast,
  paused,
  onDismiss,
}: {
  toast: Shown
  paused: boolean
  onDismiss: (id: number) => void
}) {
  const { id, tone = 'done', action } = toast

  useEffect(() => {
    if (paused) return
    const timer = window.setTimeout(() => onDismiss(id), duration)
    return () => window.clearTimeout(timer)
  }, [id, paused, onDismiss])

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="flex h-full items-center gap-3 rounded-ui border border-line bg-pop py-2 ps-4 pe-2 shadow-[0_12px_24px_-12px_var(--shadow)]"
    >
      <HugeiconsIcon
        icon={tone === 'error' ? Alert02Icon : CheckmarkCircle02Icon}
        size={16}
        strokeWidth={1.8}
        aria-hidden="true"
        className={tone === 'error' ? 'shrink-0 text-hot-fg' : 'shrink-0 text-ok-fg'}
      />
      <p className="min-w-0 flex-1 truncate font-medium">{toast.message}</p>
      {action && (
        <button
          type="button"
          onClick={() => {
            action.onClick()
            onDismiss(id)
          }}
          className="btn-ghost h-7 px-2.5 py-0 text-[13px]"
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label="Cerrar aviso"
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-ui text-muted hover:bg-chip hover:text-fg"
      >
        <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  )
}
