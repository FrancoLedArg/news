'use server'

import * as z from 'zod'

import { requireStaff } from '@/lib/auth/requireStaff'
import { staffAction } from '@/lib/safeAction'
import { imageUrl } from '@/utils/db/images'
import {
  discardDraft,
  postForEdit,
  PostRefused,
  publishPost,
  savePost,
  unpublishPost,
} from '@/utils/db/posts'
import { postFormInput } from '@/utils/postInput'

const id = z.object({ id: z.number().int().positive() })

/** A refused save comes back as `{ error }` (Spanish); anything else is a server error. */
async function refusedAsError<T>(run: () => Promise<T>) {
  try {
    return await run()
  } catch (error) {
    if (error instanceof PostRefused) return { error: error.message }
    throw error
  }
}

/** The post form's autosave (#170). Without `id` it creates the post, signed by whoever is logged in. */
export const savePostAction = staffAction
  .metadata({ permission: { post: ['create'] } })
  .inputSchema(postFormInput)
  .action(async ({ parsedInput, ctx }) => {
    if (parsedInput.id !== undefined) await requireStaff({ post: ['edit'] })
    return refusedAsError(() => savePost(parsedInput, Number(ctx.session.user.id)))
  })

/**
 * Publicar and Publicar cambios: saves the form as it is, then publishes it. Answers the post's id and what is
 * missing (empty when it went up), or `{ error }`.
 */
export const publishPostAction = staffAction
  .metadata({ permission: { post: ['create', 'edit', 'publish'] } })
  .inputSchema(postFormInput)
  .action(async ({ parsedInput, ctx }) =>
    refusedAsError(async () => {
      const saved = await savePost(parsedInput, Number(ctx.session.user.id))
      return { id: saved.id, ...(await publishPost(saved.id)) }
    }),
  )

/** Descartar: the published version stays, the changes go. Answers the post as published, for the form. */
export const discardDraftAction = staffAction
  .metadata({ permission: { post: ['edit'] } })
  .inputSchema(id)
  .action(async ({ parsedInput }) =>
    refusedAsError(async () => {
      await discardDraft(parsedInput.id)
      const { cover, ...post } = (await postForEdit(parsedInput.id))!
      return {
        error: undefined,
        post: { ...post, cover: cover && { ...cover, url: imageUrl(cover) } },
      }
    }),
  )

/** Despublicar: off the site at once. */
export const unpublishPostAction = staffAction
  .metadata({ permission: { post: ['publish'] } })
  .inputSchema(id)
  .action(async ({ parsedInput }) =>
    refusedAsError(async () => {
      await unpublishPost(parsedInput.id)
      return { error: undefined }
    }),
  )
