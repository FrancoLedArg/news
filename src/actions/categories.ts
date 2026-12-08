'use server'

import { returnValidationErrors } from 'next-safe-action'
import * as z from 'zod'

import { requireStaff } from '@/lib/auth/requireStaff'
import { staffAction } from '@/lib/safeAction'
import { categoryFormInput } from '@/utils/categoryInput'
import {
  addCategory,
  CategoryError,
  deleteCategory,
  nameTaken,
  updateCategory,
} from '@/utils/db/categories'

/**
 * Guardar on the category form (#110): creates one without `id`, else saves it (a new name moves its address, and
 * the old one keeps working). A guest may create a category too, from the post form (#167), but not edit one.
 */
export const saveCategoryAction = staffAction
  .metadata({ permission: { category: ['create'] } })
  .inputSchema(categoryFormInput)
  .action(async ({ parsedInput: { id, ...input } }) => {
    try {
      if (id === undefined) return { id: (await addCategory(input)).id }
      await requireStaff({ category: ['edit'] })
      return { id: (await updateCategory(id, input)).id }
    } catch (error) {
      // A broken rule goes back to the form: a taken name under Nombre, anything else as a message.
      if (!(error instanceof CategoryError)) throw error
      return error.message === nameTaken
        ? returnValidationErrors(categoryFormInput, { name: { _errors: [error.message] } })
        : returnValidationErrors(categoryFormInput, { _errors: [error.message] })
    }
  })

/** The delete box: a category with posts moves them to `moveTo` first (#110). */
export const deleteCategoryAction = staffAction
  .metadata({ permission: { category: ['delete'] } })
  .inputSchema(z.object({ id: z.number().int(), moveTo: z.number().int().optional() }))
  .action(async ({ parsedInput: { id, moveTo } }) => {
    try {
      await deleteCategory(id, moveTo)
      return { error: undefined }
    } catch (error) {
      if (error instanceof CategoryError) return { error: error.message }
      throw error
    }
  })
