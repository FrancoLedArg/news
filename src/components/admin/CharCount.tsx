'use client'
import { useFormFields } from '@payloadcms/ui'
import type { TextFieldClientProps } from 'payload'

/** "34 / 80 caracteres" under a text field with a maximum length; marked once the text is too long. */
export function CharCount({ path, field }: TextFieldClientProps) {
  const value = useFormFields(([fields]) => fields[path]?.value)
  const count = typeof value === 'string' ? value.length : 0
  const max = field.maxLength ?? 0
  return (
    <div className={`char-count${count > max ? ' is-over' : ''}`}>
      {count} / {max} caracteres
    </div>
  )
}
