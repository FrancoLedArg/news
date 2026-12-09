'use client'

import {
  type ChangeEvent,
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useId,
} from 'react'
import { ErrorMessage, useFormContext, useFormState, useWatch } from 'react-hook-form'

type FieldControl = {
  id: string
  name: string
  'aria-invalid'?: true
  'aria-describedby'?: string
  maxLength?: number
}

const FieldContext = createContext<FieldControl | null>(null)

/**
 * The field around a control: its `name`, and the `id` and `aria-*` the control spreads. A custom control on
 * `useController` (#188) spreads them too.
 */
export function useField() {
  const field = use(FieldContext)
  if (!field) throw new Error('A field control must sit inside <Field>.')
  return field
}

/**
 * One admin field (#188), inside an `AdminForm` or a `FormProvider`: the label (a red * when `required`), the
 * control, the help line with the counter (`max`), and the field's error, all linked to the control. The control
 * is `Input`, `Textarea`, `Select` or a custom one that reads `useField()`.
 */
export function Field({
  name,
  label,
  required,
  help,
  max,
  labelClassName = 'text-[13px] font-semibold',
  children,
}: {
  name: string
  label: ReactNode
  required?: boolean
  help?: ReactNode
  max?: number
  labelClassName?: string
  children: ReactNode
}) {
  const id = useId()
  const { getFieldState } = useFormContext()
  const { error } = getFieldState(name, useFormState({ name }))
  const helpId = help || max ? `${id}-help` : undefined
  // An error with no message (the post's text: its cards show what's missing) marks the control only.
  const errorId = error?.message ? `${id}-error` : undefined
  const control: FieldControl = {
    id,
    name,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [helpId, errorId].filter(Boolean).join(' ') || undefined,
    ...(max && { maxLength: max }),
  }

  return (
    <div className="grid gap-[7px]">
      <label htmlFor={id} className={labelClassName}>
        {label}
        {required && (
          <i aria-hidden="true" className="ms-1 text-hot-fg not-italic">
            *
          </i>
        )}
      </label>
      <FieldContext value={control}>{children}</FieldContext>
      {helpId && (
        <div id={helpId} className="flex justify-between gap-3 text-[12.5px] text-muted">
          {help && <span>{help}</span>}
          {max && <Counter name={name} max={max} />}
        </div>
      )}
      <ErrorMessage
        name={name}
        render={({ message }) =>
          message && (
            <p id={errorId} className="text-[13px] font-medium text-hot-fg">
              {message}
            </p>
          )
        }
      />
    </div>
  )
}

/** "12 / 160": only this re-renders as the field changes. */
function Counter({ name, max }: { name: string; max: number }) {
  const value: unknown = useWatch({ name })
  return (
    <span className="ms-auto whitespace-nowrap tabular-nums">
      {typeof value === 'string' ? value.length : 0} / {max}
    </span>
  )
}

/** `register` for the field around it, plus its id and aria-*. A control's own `onChange` runs first. */
function useRegister<E extends HTMLElement & { value: string }>(
  onChange?: (event: ChangeEvent<E>) => void,
) {
  const { name, ...control } = useField()
  const registered = useFormContext().register(name)
  return {
    ...control,
    ...registered,
    onChange: (event: ChangeEvent<E>) => {
      onChange?.(event)
      return registered.onChange(event)
    },
  }
}

export function Input({ className = '', onChange, ...props }: ComponentProps<'input'>) {
  return <input className={`field ${className}`} {...props} {...useRegister(onChange)} />
}

export function Textarea({ className = '', onChange, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={`field ${className}`} {...props} {...useRegister(onChange)} />
}

export function Select({ className = '', onChange, ...props }: ComponentProps<'select'>) {
  return <select className={`field ${className}`} {...props} {...useRegister(onChange)} />
}
