'use client'

import { useEffect } from 'react'
import { ErrorMessage, useForm, useWatch } from 'react-hook-form'

import { AdminForm } from '@/components/admin/AdminForm'

import { LoginCard } from '../LoginCard'
import { signIn } from '../login'
import { SubmitButton } from '../SubmitButton'
import { CodeBoxes } from './CodeBoxes'
import { emptyCode } from './digits'
import { ResendCode } from './ResendCode'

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
  const form = useForm({ defaultValues: { code: emptyCode() } })
  // Only the yes/no re-renders the step, not each digit.
  const complete = useWatch({
    control: form.control,
    name: 'code',
    compute: (code) => code.every(Boolean),
  })

  useEffect(() => {
    if (failed) form.setError('root.server', { message: failed })
  }, [failed, form])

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
          if (refused) {
            form.setError('root.server', { message: refused })
            return form.setFocus('code')
          }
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
        <SubmitButton disabled={!complete}>Ingresar</SubmitButton>
        <div className="flex flex-wrap justify-between gap-3 text-[13.5px]">
          {/* A code was just sent, unless a refused link opened this step. */}
          <ResendCode email={email} codeJustSent={!failed} />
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
