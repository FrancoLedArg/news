import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'

/** A Hugeicons icon as the admin draws them (#170): 1.8 stroke, hidden from screen readers. */
export function Icon({ icon, size = 16 }: { icon: IconSvgElement; size?: number }) {
  return (
    <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
  )
}
