import { type RefObject, useEffect, useRef } from 'react'

const focusable =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * A window's focus trap, from app-dialog-1: while `active`, focus moves inside (to item `first` when it isn't there
 * yet), Tab and Shift+Tab stay inside and Esc calls `onEscape`. The windows, the ad drawer and the phone menu use it.
 */
export function useFocusTrap(
  panel: RefObject<HTMLElement | null>,
  { active, onEscape, first = 0 }: { active: boolean; onEscape: () => void; first?: number },
) {
  // The latest onEscape, so a parent's new function each render doesn't re-run the effect.
  const escape = useRef(onEscape)
  useEffect(() => {
    escape.current = onEscape
  })

  useEffect(() => {
    if (!active) return
    const items = () => Array.from(panel.current?.querySelectorAll<HTMLElement>(focusable) ?? [])
    if (!panel.current?.contains(document.activeElement))
      (items()[first] ?? items()[0] ?? panel.current)?.focus({ preventScroll: true })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        escape.current()
        return
      }
      if (event.key !== 'Tab') return
      const all = items()
      const [head, last] = [all[0], all[all.length - 1]]
      if (!head || !last) return
      if (event.shiftKey && document.activeElement === head) {
        event.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        head.focus({ preventScroll: true })
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [active, first, panel])
}

/** Puts focus back where it was before a window opened, once it closes (`open` false) or goes away. */
export function useFocusReturn(open = true) {
  useEffect(() => {
    if (!open) return
    const back = document.activeElement as HTMLElement | null
    return () => back?.focus({ preventScroll: true })
  }, [open])
}
