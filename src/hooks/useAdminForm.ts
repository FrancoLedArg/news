'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useHookFormAction } from '@next-safe-action/adapter-react-hook-form/hooks'
import type { SingleInputActionFn } from 'next-safe-action/hooks'
import type * as z from 'zod'

import { useLeaveGuard } from '@/components/admin/AdminLink'
import { useToast } from '@/components/admin/Toasts'

type Args<Schema extends z.ZodType, ShapedErrors, Data> = Parameters<
  typeof useHookFormAction<string, Schema, ShapedErrors, Data>
>

/**
 * Every admin form (#165: React Hook Form + next-safe-action's adapter + zod): the schema checks in the browser and
 * again in the action, a field error from the action lands under its field, any other refusal or failure is a
 * toast, a save resets the form to what was saved, and unsaved changes make the admin's links ask first.
 * `onSaved` runs after a save; the text it returns is the success toast.
 */
export function useAdminForm<Schema extends z.ZodType, ShapedErrors, Data>(
  action: SingleInputActionFn<string, Schema, ShapedErrors, Data>,
  schema: Schema,
  {
    defaultValues,
    onSaved,
  }: {
    defaultValues: NonNullable<
      NonNullable<Args<Schema, ShapedErrors, Data>[2]>['formProps']
    >['defaultValues']
    onSaved?: (data: Data | undefined, input: z.input<Schema>) => string | void
  },
) {
  const toast = useToast()
  // zodResolver's overloads can't follow a generic schema; the adapter's resolver type is the schema's own.
  const resolver = zodResolver(schema as never) as unknown as Args<Schema, ShapedErrors, Data>[1]
  const hook = useHookFormAction(action, resolver, {
    formProps: { defaultValues },
    actionProps: {
      onSuccess: ({ data, input }) => {
        hook.form.reset(input)
        const message = onSaved?.(data, input as z.input<Schema>)
        if (message) toast({ message })
      },
      onError: ({ error }) => {
        const formError = (error.validationErrors as { _errors?: string[] } | undefined)?._errors
        const message = error.serverError ?? formError?.[0]
        if (message) toast({ message, tone: 'error' })
      },
    },
  })
  useLeaveGuard(hook.form.formState.isDirty)
  return hook
}
