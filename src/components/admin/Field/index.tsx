'use client'

import {
  type ChangeEvent,
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useId,
} from 'react'
import { ErrorMessage, get, useFormContext, useFormState, useWatch } from 'react-hook-form'

type FieldControl = {
  id: string
  name: string
  'aria-invalid'?: true
  'aria-describedby'?: string
  maxLength?: number
}

const FieldContext = createContext<FieldControl | null>(null)

/** The field around a control: its `name`, and the `id` and `aria-*` a custom control spreads. */
export function useField() {
  const field = use(FieldContext)
  if (!field) throw new Error('A field control must sit inside <Field>.')
  return field
}

/** A label, its control (`Input`, `Textarea`, `Select` or one that reads `useField()`), help, counter and error. */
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
  const { errors } = useFormState({ name, exact: true })
  const error = get(errors, name) as { message?: string } | undefined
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
          <>
            <i aria-hidden="true" className="ms-1 text-hot-fg not-italic">
              *
            </i>
            <span className="sr-only"> (obligatorio)</span>
          </>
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

/** A control's own `onChange` runs before the form's. */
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

// The props useRegister sets: a caller's would be silently replaced.
type Registered = 'onBlur' | 'ref' | 'name' | 'id' | 'aria-invalid' | 'aria-describedby'

export function Input({
  className = '',
  onChange,
  ...props
}: Omit<ComponentProps<'input'>, Registered>) {
  return <input className={`field ${className}`} {...props} {...useRegister(onChange)} />
}

export function Textarea({
  className = '',
  onChange,
  ...props
}: Omit<ComponentProps<'textarea'>, Registered>) {
  return <textarea className={`field ${className}`} {...props} {...useRegister(onChange)} />
}

export function Select({
  className = '',
  onChange,
  ...props
}: Omit<ComponentProps<'select'>, Registered>) {
  return <select className={`field ${className}`} {...props} {...useRegister(onChange)} />
}
