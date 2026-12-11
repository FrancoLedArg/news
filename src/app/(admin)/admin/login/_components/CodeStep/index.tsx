'use client'

import { useEffect } from 'react'
import { ErrorMessage, FormProvider, useForm, useWatch } from 'react-hook-form'

import { emptyCode } from '../../_utils/digits'
import { signIn } from '../../_utils/login'
import { CodeBoxes } from '../CodeBoxes'
import { LoginCard } from '../LoginCard'
import { ResendCode } from '../ResendCode'
import { SubmitButton } from '../SubmitButton'

/** `failed`: the emailed link's refusal, when the link opened this step. */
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
      <FormProvider {...form}>
        <form
          noValidate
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
        </form>
      </FormProvider>
    </LoginCard>
  )
}
