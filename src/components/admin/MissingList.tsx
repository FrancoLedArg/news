'use client'
import { useFormFields } from '@payloadcms/ui'

import { missingForPublish, type PostToCheck } from '../../lib/postComplete'
import { useCoverImage } from './CoverPreview'

/** What the post in the form still needs before it can be published (#68). */
export function useMissing() {
  const [title, highlight, summary, coverImage, categories, body] = useFormFields(([fields]) =>
    ['title', 'highlight', 'summary', 'coverImage', 'categories', 'body'].map(
      (name) => fields[name]?.value,
    ),
  )
  const cover = useCoverImage()
  return missingForPublish(
    { title, highlight, summary, coverImage, categories, body } as PostToCheck,
    cover?.width,
  )
}

/** "Falta: …" at the top of the post form, above both tabs. */
export function MissingList() {
  const missing = useMissing()
  if (missing.length === 0) return null
  return (
    <div className="field-type missing-list" role="status">
      <b>Falta:</b>
      <ul>
        {missing.map(({ field, text }) => (
          <li key={field}>{text}</li>
        ))}
      </ul>
    </div>
  )
}
