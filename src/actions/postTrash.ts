'use server'

import * as z from 'zod'

import { staffAction } from '@/lib/safeAction'
import { deletePostsForever, restorePosts, trashPost } from '@/utils/db/posts'
import { dbId } from '@/utils/dbId'

const id = dbId
// One page of the Papelera at most.
const ids = z.array(id).min(1).max(25)

/** Sends a post to the Papelera (#170). The post form (#177) can use it too. */
export const sendPostToTrash = staffAction
  .metadata({ permission: { post: ['trash'] } })
  .inputSchema(z.object({ id }))
  .action(async ({ parsedInput }) => trashPost(parsedInput.id))

/** Restaurar (back as Borradores, #142), or Deshacer right after a send (`asBefore`: back as they were). */
export const restorePostsFromTrash = staffAction
  .metadata({ permission: { post: ['trash'] } })
  .inputSchema(z.object({ ids, asBefore: z.boolean().optional() }))
  .action(async ({ parsedInput }) => restorePosts(parsedInput.ids, parsedInput))

/** Eliminar para siempre, from the Papelera only. Guests can't (#167). */
export const deletePostsFromTrash = staffAction
  .metadata({ permission: { post: ['delete'] } })
  .inputSchema(z.object({ ids }))
  .action(async ({ parsedInput }) => deletePostsForever(parsedInput.ids))
