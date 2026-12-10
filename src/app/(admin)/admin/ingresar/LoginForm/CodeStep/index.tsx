'use client'

import { useEffect, useMemo, useState } from 'react'
import { ErrorMessage, useForm, useWatch } from 'react-hook-form'

import { AdminForm } from '@/components/admin/AdminForm'

import { LoginCard } from '../LoginCard'
import { sendCode, signIn } from '../login'
import { SubmitButton } from '../SubmitButton'
import { CodeBoxes, codeLength, emptyCode } from './CodeBoxes'

// Better Auth allows 3 codes a minute.
const resendWait = 60
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * Step 2: the code sent to `email`. Logs in and goes to `next`; a refusal shows under the boxes and clears on the
 * next try. `failed` is the emailed link's refusal, when the link opened this step.
 */
export function CodeStep({
  email,
  next,
  failed,
  onBack,
}: {
  email: string
  next: string
  failed?: string
  onBack: () => void
}) {
  // The link's refusal, through React Hook Form's own `errors` option. Kept stable: the form applies it again whenever
  // it changes, which would bring it back after a resend or a later refusal.
  const errors = useMemo(
    () => (failed ? { root: { server: { message: failed } } } : undefined),
    [failed],
  )
  const form = useForm({ defaultValues: { code: emptyCode() }, errors })
  const code = useWatch({ control: form.control, name: 'code' })
  // A code was just sent, unless the link opened this step.
  const [wait, setWait] = useState(failed ? 0 : resendWait)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function resend() {
    form.clearErrors('root.server')
    // Hides the button at once, so a second click sends nothing.
    setWait(resendWait)
    const refused = await sendCode(email)
    if (!refused) return form.setValue('code', emptyCode())
    setWait(0)
    form.setError('root.server', { message: refused })
  }

  return (
    <LoginCard
      title="Revise su correo"
      text={
        <>
          Enviamos un enlace a <b className="text-fg">{email}</b>. Ábralo en esta computadora, o
          escriba aquí el código de 6 cifras.
        </>
      }
    >
      <AdminForm
        form={form}
        onSubmit={form.handleSubmit(async ({ code }) => {
          const refused = await signIn(email, code.join(''))
          if (refused) return form.setError('root.server', { message: refused })
          window.location.assign(next)
        })}
        className="grid gap-4"
      >
        <CodeBoxes />
        <ErrorMessage
          name="root.server"
          render={({ message }) => (
            <p className="text-[13.5px] font-medium text-hot-fg" role="alert">
              {message}
            </p>
          )}
        />
        <SubmitButton disabled={code.join('').length < codeLength}>Ingresar</SubmitButton>
        <div className="flex flex-wrap justify-between gap-3 text-[13.5px]">
          {wait > 0 ? (
            <span className="text-muted tabular-nums">Enviar otro código en {clock(wait)}</span>
          ) : (
            <button
              type="button"
              className="cursor-pointer underline"
              onClick={() => void resend()}
              disabled={form.formState.isSubmitting}
            >
              Enviar otro código
            </button>
          )}
          <button type="button" className="cursor-pointer underline" onClick={onBack}>
            Usar otro correo
          </button>
        </div>
        <p className="text-[12.5px] leading-normal text-muted">
          El enlace y el código sirven una sola vez y vencen en pocos minutos.
        </p>
      </AdminForm>
    </LoginCard>
  )
}
