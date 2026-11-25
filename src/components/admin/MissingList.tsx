'use client'
import { useFormFields } from '@payloadcms/ui'

import { missingForPublish, type PostToCheck } from '../../lib/postComplete'
import { useCoverImage } from './CoverPreview'

/** "Falta: …" at the top of the post form: what the post still needs before it can be published (#68). */
export function MissingList() {
  const [title, highlight, summary, coverImage, categories, body] = useFormFields(([fields]) =>
    ['title', 'highlight', 'summary', 'coverImage', 'categories', 'body'].map(
      (name) => fields[name]?.value,
    ),
  )
  const cover = useCoverImage()
  const missing = missingForPublish(
    { title, highlight, summary, coverImage, categories, body } as PostToCheck,
    cover?.width,
  )
  if (missing.length === 0) return null
  return (
    <div className="field-type missing-list" role="status">
      <b>Falta:</b>
      <ul>
        {missing.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
