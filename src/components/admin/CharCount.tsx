'use client'
import { useField } from '@payloadcms/ui'
import type { FieldDescriptionClientProps, TextFieldClient } from 'payload'

/** A text field's help text with a "12 / 160" count beside it, always shown. */
export function CharCount({ field, path }: FieldDescriptionClientProps<TextFieldClient>) {
  const { value } = useField<string>({ path })
  const description = field.admin?.description
  return (
    <div className="field-description char-count">
      <span>{typeof description === 'string' ? description : null}</span>
      <span className="char-count__count">
        {value?.length ?? 0} / {field.maxLength}
      </span>
    </div>
  )
}
