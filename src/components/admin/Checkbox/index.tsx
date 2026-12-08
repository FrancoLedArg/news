'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { MinusSignIcon, Tick02Icon } from '@hugeicons/core-free-icons'
import { useEffect, useRef } from 'react'

/** data-table-2's checkbox, with its "some selected" dash: the Papeleras' rows (#170). */
export function Checkbox({
  checked,
  mixed = false,
  onChange,
  label,
}: {
  checked: boolean
  mixed?: boolean
  onChange: () => void
  label: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = mixed
  }, [mixed])
  return (
    <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
      <input
        ref={ref}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-label={label}
        className="peer size-4 shrink-0 cursor-pointer appearance-none rounded-[var(--rb-r-xs)] border border-fg/50 bg-canvas checked:border-transparent checked:bg-rb-accent indeterminate:border-transparent indeterminate:bg-rb-accent hover:not-checked:border-fg"
      />
      <HugeiconsIcon
        icon={mixed ? MinusSignIcon : Tick02Icon}
        size={12}
        strokeWidth={2.5}
        aria-hidden="true"
        className="pointer-events-none absolute text-rb-accent-fg opacity-0 peer-checked:opacity-100 peer-indeterminate:opacity-100"
      />
    </span>
  )
}
