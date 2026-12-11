'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ErrorMessage, useForm, useWatch } from 'react-hook-form'

import { AdminForm } from '@/components/admin/AdminForm'
import { Field, Input } from '@/components/admin/Field'
import { staffFormSchema } from '@/utils/staffForm'

import { LoginCard } from '../LoginCard'
import { sendCode } from '../login'
import { SubmitButton } from '../SubmitButton'

// The same email rule as the Staff form.
const emailSchema = staffFormSchema.pick({ email: true })

/** Step 1: the email. Sends the code, then `onSent` opens the code step. */
export function EmailStep({ email, onSent }: { email: string; onSent: (email: string) => void }) {
  const form = useForm({ resolver: zodResolver(emailSchema), defaultValues: { email } })
  // Only the yes/no re-renders the step, not each key.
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
      <AdminForm
        form={form}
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
      </AdminForm>
    </LoginCard>
  )
}
