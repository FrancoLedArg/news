'use client'

import { Loading03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import type { ReactNode } from 'react'
import { useFormState } from 'react-hook-form'

/** A login step's full-width button, with the spinner while it sends. */
export function SubmitButton({ disabled, children }: { disabled: boolean; children: ReactNode }) {
  const { isSubmitting, isSubmitSuccessful } = useFormState()
  // After a good submit the step is leaving (to the code step or the next page): it stays busy.
  const busy = isSubmitting || isSubmitSuccessful
  return (
    <button type="submit" className="btn w-full py-3 text-[15px]" disabled={busy || disabled}>
      {busy && (
        <HugeiconsIcon
          icon={Loading03Icon}
          size={16}
          strokeWidth={1.8}
          aria-hidden="true"
          className="animate-spin motion-reduce:animate-none"
        />
      )}
      {children}
    </button>
  )
}
