'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useHookFormAction } from '@next-safe-action/adapter-react-hook-form/hooks'
import type { SingleInputActionFn } from 'next-safe-action/hooks'
import { type BaseSyntheticEvent, useRef } from 'react'
import type * as z from 'zod'

import { useLeaveGuard } from '@/components/admin/LeaveGuard'
import { useToast } from '@/components/admin/Toasts'
import { failedMessage } from '@/utils/refused'

type Args<Schema extends z.ZodType, ShapedErrors, Data> = Parameters<
  typeof useHookFormAction<string, Schema, ShapedErrors, Data>
>

/**
 * A form that saves through an action: a field error lands under its field, any other failure is a toast, a save
 * resets the form to what was saved, and unsaved changes ask before leaving. `onSaved` returns the success toast.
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
  // What the fields held at submit: text typed while the save runs must survive it.
  const submitted = useRef<unknown>(undefined)
  // zodResolver's overloads can't follow a generic schema; the adapter's resolver type is the schema's own.
  const resolver = zodResolver(schema as never) as unknown as Args<Schema, ShapedErrors, Data>[1]
  const hook = useHookFormAction(action, resolver, {
    formProps: { defaultValues },
    actionProps: {
      onSuccess: ({ data, input }) => {
        const typedSince =
          JSON.stringify(hook.form.getValues()) !== JSON.stringify(submitted.current)
        // Not keepValues always: the saved value is trimmed, and a kept trailing space would stay unsaved.
        hook.form.reset(input, { keepValues: typedSince })
        const message = onSaved?.(data, input as z.input<Schema>)
        if (message) toast({ message })
      },
      onError: ({ error }) => {
        const formError = (error.validationErrors as { _errors?: string[] } | undefined)?._errors
        const message =
          error.serverError ?? formError?.[0] ?? (error.thrownError ? failedMessage : undefined)
        if (message) toast({ message, tone: 'error' })
      },
    },
  })
  useLeaveGuard(hook.form.formState.isDirty)
  return {
    ...hook,
    handleSubmitWithAction: (event?: BaseSyntheticEvent) => {
      submitted.current = hook.form.getValues()
      // A request that fails on the network rejects here too; onError has already shown it.
      return hook.handleSubmitWithAction(event).catch(() => {})
    },
  }
}
