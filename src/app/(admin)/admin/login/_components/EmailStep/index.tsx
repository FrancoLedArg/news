'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ErrorMessage, FormProvider, useForm, useWatch } from 'react-hook-form'

import { Field, Input } from '@/components/admin/Field'
import { staffFormSchema } from '@/utils/staffForm'

import { sendCode } from '../../_utils/login'
import { LoginCard } from '../LoginCard'
import { SubmitButton } from '../SubmitButton'

const emailSchema = staffFormSchema.pick({ email: true })

export function EmailStep({ email, onSent }: { email: string; onSent: (email: string) => void }) {
  const form = useForm({ resolver: zodResolver(emailSchema), defaultValues: { email } })
  const empty = useWatch({
    control: form.control,
    name: 'email',
    compute: (email) => !email.trim(),
  })

  return (
    <LoginCard
      title="Ingresar al panel"
      text="Escriba su correo. Le enviaremos un enlace para entrar."
    >
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(async ({ email }) => {
            const refused = await sendCode(email)
            if (refused) {
              form.setError('root.server', { message: refused })
              return form.setFocus('email')
            }
            // Unknown and blocked addresses get this same screen, so nobody learns who is staff.
            onSent(email)
          })}
          className="grid gap-4"
        >
          <Field name="email" label="Correo electrónico" labelClassName="font-semibold">
            <Input type="email" placeholder="nombre@ejemplo.com" autoComplete="email" autoFocus />
          </Field>
          <ErrorMessage
            name="root.server"
            render={({ message }) => (
              <p className="text-[13.5px] font-medium text-hot-fg" role="alert">
                {message}
              </p>
            )}
          />
          <SubmitButton disabled={empty}>Enviar enlace</SubmitButton>
          <p className="text-center text-[12.5px] leading-normal text-muted">
            Solo para el staff de BOTICA.
          </p>
        </form>
      </FormProvider>
    </LoginCard>
  )
}
