'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { type ReactNode, useId, useRef } from 'react'

import { useFocusReturn, useFocusTrap } from '@/hooks/useFocusTrap'

const ease: [number, number, number, number] = [0.2, 0, 0, 1]

/** Copy rule for a confirm box: a question plus the consequence, then the verb and Cancelar. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide,
  alert,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children?: ReactNode
  /** The buttons, Cancelar first. */
  footer?: ReactNode
  wide?: boolean
  /** A confirm box: screen readers announce it as an alert. */
  alert?: boolean
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const reduce = useReducedMotion()
  // Before the trap: it must read the opener before the trap moves focus inside.
  useFocusReturn(open)
  // The first control after the ✕: in a confirm box that is Cancelar, the safe answer.
  useFocusTrap(panelRef, { active: open, onEscape: onClose, first: 1 })

  const fade = { duration: reduce ? 0 : 0.18, ease }
  const out = { opacity: 0, transition: { duration: reduce ? 0 : 0.12, ease } }

  return (
    <AnimatePresence initial={false}>
      {open && (
        <>
          <motion.div
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-black/25 dark:bg-black/60"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={out}
            transition={fade}
          />
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
            <motion.div
              ref={panelRef}
              role={alert ? 'alertdialog' : 'dialog'}
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={description ? descriptionId : undefined}
              tabIndex={-1}
              className={`pointer-events-auto flex max-h-full w-full flex-col overflow-hidden rounded-ui border border-line bg-nav shadow-[0_12px_24px_-12px_var(--shadow)] outline-none ${wide ? 'max-w-[720px]' : 'max-w-md'}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={out}
              transition={fade}
            >
              <div className="mx-1 mt-1 flex min-h-0 flex-1 flex-col overflow-y-auto rounded-[calc(var(--rb-radius)-2px)] border border-line bg-canvas last:mb-1">
                <header className="relative flex flex-col gap-1.5 p-5 pe-14">
                  <h2 id={titleId} className="text-[16px]/[20px] font-semibold tracking-[-0.015em]">
                    {title}
                  </h2>
                  {description && (
                    <p id={descriptionId} className="text-[14px]/[20px] text-muted">
                      {description}
                    </p>
                  )}
                  <button
                    type="button"
                    aria-label="Cerrar"
                    onClick={onClose}
                    className="absolute end-4 top-4 grid size-7 cursor-pointer place-items-center rounded-ui text-muted hover:bg-chip hover:text-fg"
                  >
                    <HugeiconsIcon
                      icon={Cancel01Icon}
                      size={16}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  </button>
                </header>
                {children && (
                  <div className="flex min-w-0 flex-col gap-4 px-5 pb-5">{children}</div>
                )}
              </div>
              {footer && (
                <footer className="flex min-h-11 shrink-0 flex-col-reverse gap-2 p-2 sm:flex-row sm:justify-end [&>button]:w-full [&>button]:py-1.5 sm:[&>button]:w-auto">
                  {footer}
                </footer>
              )}
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  )
}
