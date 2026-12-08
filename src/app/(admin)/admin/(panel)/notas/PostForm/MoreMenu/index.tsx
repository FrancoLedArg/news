'use client'

import { Delete02Icon, MoreHorizontalIcon, ViewOffSlashIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useEffect, useRef, useState } from 'react'

const item =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-ui px-2.5 py-2 text-left text-[14px] hover:bg-nav-active'

/** The "⋯" button next to Publicar (#106): Despublicar while the post is live, and Mover a la papelera. */
export function MoreMenu({
  onUnpublish,
  onTrash,
}: {
  onUnpublish?: () => void
  onTrash?: () => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // As the user menu (app-sidebar-1): a click outside or Esc closes; arrows move between the items.
  useEffect(() => {
    if (!open) return
    const items = () =>
      Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    items()[0]?.focus({ preventScroll: true })
    const onPointerDown = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const all = items()
      const index = all.indexOf(document.activeElement as HTMLElement)
      const move = (to: number) => {
        event.preventDefault()
        all[(to + all.length) % all.length]?.focus({ preventScroll: true })
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus({ preventScroll: true })
      } else if (event.key === 'ArrowDown') move(index + 1)
      else if (event.key === 'ArrowUp') move(index - 1)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open])

  const pick = (run: () => void) => () => {
    setOpen(false)
    run()
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Más acciones"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!onUnpublish && !onTrash}
        onClick={() => setOpen(!open)}
        className="grid size-[38px] cursor-pointer place-items-center rounded-ui border border-line bg-canvas text-muted hover:border-fg hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
      >
        <HugeiconsIcon icon={MoreHorizontalIcon} size={18} />
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Más acciones"
          className="absolute top-[calc(100%+6px)] right-0 z-30 grid min-w-[220px] gap-0.5 rounded-ui border border-line bg-pop p-1.5 text-fg shadow-[0_10px_30px_var(--shadow)]"
        >
          {onUnpublish && (
            <button type="button" role="menuitem" className={item} onClick={pick(onUnpublish)}>
              <HugeiconsIcon icon={ViewOffSlashIcon} size={16} />
              Despublicar
            </button>
          )}
          {onTrash && (
            <button
              type="button"
              role="menuitem"
              className={`${item} text-danger-text`}
              onClick={pick(onTrash)}
            >
              <HugeiconsIcon icon={Delete02Icon} size={16} />
              Mover a la papelera
            </button>
          )}
        </div>
      )}
    </div>
  )
}
