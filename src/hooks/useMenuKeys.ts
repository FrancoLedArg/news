import { type RefObject, useEffect, useRef } from 'react'

/** A menu's keys: arrows, Home and End move; Esc closes back to the trigger; Tab or a click outside closes. */
export function useMenuKeys(
  open: boolean,
  {
    root,
    menu,
    trigger,
    onClose,
  }: {
    root: RefObject<HTMLElement | null>
    menu: RefObject<HTMLElement | null>
    trigger: RefObject<HTMLElement | null>
    onClose: () => void
  },
) {
  // The latest onClose, so a parent's new function each render doesn't re-run the effect.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const items = () =>
      Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])
    items()[0]?.focus({ preventScroll: true })
    const onPointerDown = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) close.current()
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
        close.current()
        trigger.current?.focus({ preventScroll: true })
      } else if (event.key === 'ArrowDown') move(index + 1)
      else if (event.key === 'ArrowUp') move(index - 1)
      else if (event.key === 'Home') move(0)
      else if (event.key === 'End') move(all.length - 1)
      else if (event.key === 'Tab') close.current()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, root, menu, trigger])
}
