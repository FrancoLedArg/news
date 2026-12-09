'use client'

import { type ChangeEvent, type ClipboardEvent, type KeyboardEvent, useId, useRef } from 'react'
import { useController } from 'react-hook-form'

export const codeLength = 6
export const emptyCode = () => Array<string>(codeLength).fill('')

/**
 * The 6 code boxes (authentication-6) as one field, `code` (a digit per box): typing or pasting fills the next
 * boxes, Backspace and the arrows move, and the first box takes a phone's autofill.
 */
export function CodeBoxes() {
  const { field, formState } = useController<{ code: string[] }, 'code'>({ name: 'code' })
  const digits = field.value
  const busy = formState.isSubmitting || formState.isSubmitSuccessful
  const labelId = useId()
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  const focus = (index: number) => boxes.current[index]?.focus({ preventScroll: true })

  const write = (next: string[], caret: number) => {
    field.onChange(next)
    focus(Math.min(caret, codeLength - 1))
  }
  const onChange = (index: number) => (event: ChangeEvent<HTMLInputElement>) => {
    const typed = event.target.value.replace(/\D/g, '')
    if (!typed) return
    const next = [...digits]
    let caret = index
    // A box can receive a whole code (phone autofill): it spreads over the next boxes.
    for (const char of typed.slice(digits[index] && typed.length > 1 ? 1 : 0)) {
      if (caret >= codeLength) break
      next[caret] = char
      caret += 1
    }
    write(next, caret)
  }
  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault()
      const next = [...digits]
      if (next[index]) next[index] = ''
      else if (index > 0) {
        next[index - 1] = ''
        focus(index - 1)
      }
      field.onChange(next)
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      focus(index - 1)
    } else if (event.key === 'ArrowRight' && index < codeLength - 1) {
      event.preventDefault()
      focus(index + 1)
    }
  }
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, codeLength)
    if (!text) return
    event.preventDefault()
    write(
      emptyCode().map((_, i) => text[i] ?? ''),
      text.length,
    )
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
          disabled={busy}
          className="aspect-[1/1.15] w-full min-w-0 rounded-ui border border-field-line bg-canvas text-center text-[22px] font-semibold tabular-nums focus:border-fg focus:shadow-[0_0_0_3px_var(--chip)] focus:outline-none"
        />
      ))}
    </div>
  )
}
