import { completeBody } from './postBody'
import type { PostFields } from './postInput'

// What publishing a post needs, in the form's order (#106). The optional fields never show up here.
const required = [
  { field: 'categoryIds', label: 'Categorías' },
  { field: 'title', label: 'Título' },
  { field: 'summary', label: 'Bajada' },
  { field: 'coverImageId', label: 'Foto de portada' },
] as const

type Checked = Pick<PostFields, 'categoryIds' | 'title' | 'summary' | 'coverImageId' | 'body'>

export type Missing = { field: (typeof required)[number]['field'] | 'body'; label: string }

/**
 * The "Falta" box, and what Publicar refuses (#106): the required fields still empty, then the text when one of its
 * cards lacks what the site needs (#169). A post with no text can go up.
 */
export function missingToPublish(fields: Checked): Missing[] {
  const missing: Missing[] = required.filter(({ field }) => {
    const value = fields[field]
    return Array.isArray(value) ? value.length === 0 : !String(value ?? '').trim()
  })
  if (fields.body !== null && !completeBody.safeParse(fields.body).success)
    missing.push({ field: 'body', label: 'Texto' })
  return missing
}
