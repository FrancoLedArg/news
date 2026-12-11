'use client'

import { useEffect, useState } from 'react'
import { useFormContext, useFormState } from 'react-hook-form'

import { emptyCode } from '../../_utils/digits'
import { sendCode } from '../../_utils/login'

// Better Auth allows 3 codes a minute.
const resendWait = 60
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function ResendCode({ email, codeJustSent }: { email: string; codeJustSent: boolean }) {
  const { clearErrors, setError, setFocus, setValue } = useFormContext<{ code: string[] }>()
  const { isSubmitting } = useFormState()
  const [wait, setWait] = useState(codeJustSent ? resendWait : 0)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((left) => left - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function resend() {
    clearErrors('root.server')
    // Hides the button at once, so a second click sends nothing.
    setWait(resendWait)
    // The button turns into the countdown: focus goes where the new code will be typed.
    setFocus('code')
    const refused = await sendCode(email)
    if (!refused) return setValue('code', emptyCode())
    setWait(0)
    setError('root.server', { message: refused })
  }

  return wait > 0 ? (
    <span className="text-muted tabular-nums">Enviar otro código en {clock(wait)}</span>
  ) : (
    <button
      type="button"
      className="cursor-pointer underline"
      onClick={() => void resend()}
      disabled={isSubmitting}
    >
      Enviar otro código
    </button>
  )
}
