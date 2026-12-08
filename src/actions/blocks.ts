'use server'

import * as z from 'zod'

import type { Permissions } from '@/lib/auth/permissions'
import { staffAction } from '@/lib/safeAction'
import { blockFormSchema } from '@/utils/blockInput'
import {
  deleteBlocksForever,
  duplicateBlock,
  moveBlocks,
  restoreBlocks,
  saveBlock,
  setBlockActive,
  trashBlock,
} from '@/utils/db/blocks'

const id = z.number().int().positive()
// shortcut: the blocks' Papelera has no pages (a newspaper has a handful of ads); add paging past 100.
const ids = z.array(id).min(1).max(100)
const manage: { permission: Permissions } = { permission: { block: ['manage'] } }

/** The ad panel's Guardar (#111): returns the saved block's id. */
export const saveBlockAction = staffAction
  .metadata(manage)
  .inputSchema(blockFormSchema)
  .action(async ({ parsedInput }) => ({ id: (await saveBlock(parsedInput)).id }))

/** Desactivar / Activar in the panel's state box, at once. */
export const setBlockActiveAction = staffAction
  .metadata(manage)
  .inputSchema(z.object({ id, active: z.boolean() }))
  .action(async ({ parsedInput }) => setBlockActive(parsedInput.id, parsedInput.active))

/** A drop on the map: the place's blocks on the map, in their new order. */
export const moveBlocksAction = staffAction
  .metadata(manage)
  .inputSchema(z.object({ location: z.enum(['banner', 'side']), ids }))
  .action(async ({ parsedInput }) => moveBlocks(parsedInput.location, parsedInput.ids))

/** Eliminar in the panel: to the Papelera. */
export const trashBlockAction = staffAction
  .metadata(manage)
  .inputSchema(z.object({ id }))
  .action(async ({ parsedInput }) => trashBlock(parsedInput.id))

/** Restaurar (back as Inactiva), or Deshacer right after Eliminar (`asBefore`). */
export const restoreBlocksAction = staffAction
  .metadata(manage)
  .inputSchema(z.object({ ids, asBefore: z.boolean().optional() }))
  .action(async ({ parsedInput }) => restoreBlocks(parsedInput.ids, parsedInput))

/** Eliminar para siempre, from the Papelera only. */
export const deleteBlocksAction = staffAction
  .metadata(manage)
  .inputSchema(z.object({ ids }))
  .action(async ({ parsedInput }) => deleteBlocksForever(parsedInput.ids))

/** Duplicar, in the panel's ⋯ menu: returns the copy's id. */
export const duplicateBlockAction = staffAction
  .metadata(manage)
  .inputSchema(z.object({ id }))
  .action(async ({ parsedInput }) => ({ id: (await duplicateBlock(parsedInput.id)).id }))
