'use server'

import * as z from 'zod'

import { staffAction } from '@/lib/safeAction'
import { dbId } from '@/utils/dbId'
import { discardDraft, postForEdit, publishPost, savePost, unpublishPost } from '@/utils/db/posts'
import { postFields, postFormInput } from '@/utils/postInput'

const id = z.object({ id: dbId })

/** Nueva nota's first autosave (#170): creates the post, signed by whoever is logged in. */
export const createPostAction = staffAction
  .metadata({ permission: { post: ['create'] } })
  .inputSchema(postFields)
  .action(async ({ parsedInput, ctx }) => savePost(parsedInput, Number(ctx.session.user.id)))

/** Every later autosave of the post form (#170). */
export const savePostAction = staffAction
  .metadata({ permission: { post: ['edit'] } })
  .inputSchema(postFields.extend({ id: dbId }))
  .action(async ({ parsedInput, ctx }) => savePost(parsedInput, Number(ctx.session.user.id)))

/**
 * Publicar and Publicar cambios: saves the form as it is, then publishes it. Answers the post's id and what is
 * missing (empty when it went up).
 */
export const publishPostAction = staffAction
  .metadata({ permission: { post: ['create', 'edit', 'publish'] } })
  .inputSchema(postFormInput)
  .action(async ({ parsedInput, ctx }) => {
    const saved = await savePost(parsedInput, Number(ctx.session.user.id))
    return { id: saved.id, ...(await publishPost(saved.id)) }
  })

/** Descartar: the published version stays, the changes go. Answers the post as published, for the form. */
export const discardDraftAction = staffAction
  .metadata({ permission: { post: ['edit'] } })
  .inputSchema(id)
  .action(async ({ parsedInput }) => {
    await discardDraft(parsedInput.id)
    return (await postForEdit(parsedInput.id))!
  })

/** Despublicar: off the site at once. */
export const unpublishPostAction = staffAction
  .metadata({ permission: { post: ['publish'] } })
  .inputSchema(id)
  .action(async ({ parsedInput }) => unpublishPost(parsedInput.id))
