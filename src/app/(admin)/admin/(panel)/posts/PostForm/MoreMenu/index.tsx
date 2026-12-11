'use client'

import { Delete02Icon, MoreHorizontalIcon, ViewOffSlashIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useRef, useState } from 'react'

import { useMenuKeys } from '@/hooks/useMenuKeys'

const item =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-ui px-2.5 py-2 text-left text-[14px] hover:bg-nav-active'

/** The "⋯" button next to Publicar: Despublicar while the post is live, and Mover a la papelera. */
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

  useMenuKeys(open, {
    root: rootRef,
    menu: menuRef,
    trigger: triggerRef,
    onClose: () => setOpen(false),
  })

  const pick = (run: () => void) => {
    setOpen(false)
    // The item goes away with the menu: a window the item opens returns focus here.
    triggerRef.current?.focus()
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
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => pick(onUnpublish)}
            >
              <HugeiconsIcon icon={ViewOffSlashIcon} size={16} />
              Despublicar
            </button>
          )}
          {onTrash && (
            <button
              type="button"
              role="menuitem"
              className={`${item} text-danger-text`}
              onClick={() => pick(onTrash)}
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
