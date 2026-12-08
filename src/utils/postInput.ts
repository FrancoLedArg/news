import * as z from 'zod'

const id = z.number().int().positive()
const optionalText = (max: number) => z.string().trim().max(max).default('')

/**
 * What the post form saves (#106), on every autosave: the row before the first publish, `posts.draft` after (#166).
 * Everything may be empty while writing; Publicar checks what the site needs (`missingToPublish`, `completeBody`).
 * The text (`body`) is checked by src/utils/postBody.ts in src/utils/db/posts.ts.
 */
export const postFields = z.object({
  title: optionalText(80),
  summary: optionalText(200),
  /** The first is the main one. */
  categoryIds: z.array(id).max(20).default([]),
  coverImageId: id.nullable().default(null),
  coverCaption: optionalText(300),
  photoCredit: optionalText(200),
  body: z.unknown().nullable().default(null),
  credits: optionalText(500),
})

/** The form sends the same fields, plus the post's `id` once the first autosave created it. */
export const postFormInput = postFields.extend({ id: id.optional() })

export type PostFields = z.output<typeof postFields>
