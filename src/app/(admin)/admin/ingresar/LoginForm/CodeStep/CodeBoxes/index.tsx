'use client'

import { type ChangeEvent, type ClipboardEvent, type KeyboardEvent, useId, useRef } from 'react'
import { useController } from 'react-hook-form'

import { backspace, type Change, codeLength, paste, typeInBox } from '../digits'

/**
 * The 6 code boxes (authentication-6) as one field, `code` (a digit per box): typing or pasting fills the next
 * boxes, Backspace and the arrows move, and the first box takes a phone's autofill. The rules live in `../digits.ts`.
 */
export function CodeBoxes() {
  const { field, formState } = useController<{ code: string[] }, 'code'>({ name: 'code' })
  const digits = field.value
  const busy = formState.isSubmitting || formState.isSubmitSuccessful
  const labelId = useId()
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  const focus = (index: number) => boxes.current[index]?.focus({ preventScroll: true })

  const apply = (change: Change) => {
    field.onChange(change.digits)
    focus(change.focus)
  }
  const onChange = (index: number) => (event: ChangeEvent<HTMLInputElement>) =>
    apply(typeInBox(digits, index, event.target.value, event.target.selectionStart))
  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (busy) return
    if (event.key === 'Backspace') {
      event.preventDefault()
      apply(backspace(digits, index))
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      focus(index - 1)
    } else if (event.key === 'ArrowRight' && index < codeLength - 1) {
      event.preventDefault()
      focus(index + 1)
    }
  }
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = paste(event.clipboardData.getData('text'))
    if (busy || !pasted) return
    event.preventDefault()
    apply(pasted)
  }

  return (
    <div role="group" aria-labelledby={labelId} className="grid grid-cols-6 gap-2">
      <span id={labelId} className="sr-only">
        Código de 6 cifras
      </span>
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el
            if (i === 0) field.ref(el)
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          autoFocus={i === 0}
          value={digit}
          onChange={onChange(i)}
          onKeyDown={onKeyDown(i)}
          onPaste={onPaste}
          onBlur={field.onBlur}
          aria-label={`Cifra ${i + 1}`}
          // Not `disabled`: a disabled box drops its focus to the page while the code is checked.
          readOnly={busy}
          className="aspect-[1/1.15] w-full min-w-0 rounded-ui border border-field-line bg-canvas text-center text-[22px] font-semibold tabular-nums focus:border-fg focus:shadow-[0_0_0_3px_var(--chip)] focus:outline-none"
        />
      ))}
    </div>
  )
}
