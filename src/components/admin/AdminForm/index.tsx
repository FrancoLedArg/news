'use client'

import type { ComponentProps, FormEvent } from 'react'
import { type FieldValues, FormProvider, useFormState, type UseFormReturn } from 'react-hook-form'

/**
 * Every admin form (#188): the form's fields (`Field`) read it through `FormProvider`, and a second submit while one
 * is running (Enter in a field, a second click) is ignored. Takes `form` and `handleSubmitWithAction` from
 * `useAdminForm`, or a `useForm` and its `handleSubmit(…)`.
 */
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
          void onSubmit(event)
        }}
      >
        {children}
      </form>
    </FormProvider>
  )
}
