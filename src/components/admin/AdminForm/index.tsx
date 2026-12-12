'use client'

import type { ComponentProps, FormEvent } from 'react'
import { type FieldValues, FormProvider, useFormState, type UseFormReturn } from 'react-hook-form'

/** For a form on `useHookFormAction`: a second submit while one runs (Enter in a field, a second click) is ignored. */
export function AdminForm<Values extends FieldValues, Context, Output>({
  form,
  onSubmit,
  children,
  ...props
}: Omit<ComponentProps<'form'>, 'onSubmit'> & {
  form: UseFormReturn<Values, Context, Output>
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>
}) {
  const { isSubmitting } = useFormState({ control: form.control })
  return (
    <FormProvider {...form}>
      <form
        noValidate
        {...props}
        onSubmit={(event) => {
          if (isSubmitting) return event.preventDefault()
          // A request that fails on the network rejects too; the form's onError has already shown it.
          onSubmit(event).catch(() => {})
        }}
      >
        {children}
      </form>
    </FormProvider>
  )
}
