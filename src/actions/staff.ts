'use server'

import { returnValidationErrors } from 'next-safe-action'
import * as z from 'zod'

import { staffAction } from '@/lib/safeAction'
import { deleteStaff, saveStaff, setStaffAccess, setStaffRole } from '@/utils/db/staff'
import { Refused } from '@/utils/refused'
import { emailTakenMessage, staffFormSchema } from '@/utils/staffForm'
import { dbId } from '@/utils/dbId'

const staffId = dbId

// A taken email goes under the Correo field.
async function save(staff: z.output<typeof staffFormSchema>) {
  try {
    return await saveStaff(staff)
  } catch (error) {
    if (error instanceof Refused && error.message === emailTakenMessage)
      returnValidationErrors(staffFormSchema, { email: { _errors: [emailTakenMessage] } })
    throw error
  }
}

/** Guardar on a person's page, or on Nuevo Staff (#181). */
export const saveStaffAction = staffAction
  .metadata({ permission: { user: ['create', 'update'] } })
  .inputSchema(staffFormSchema)
  .action(async ({ parsedInput }) => save(parsedInput))

/** Guardar on Mi cuenta: any staff member, only their own name and email (#181). */
export const saveAccountAction = staffAction
  .metadata({ permission: {} })
  .inputSchema(staffFormSchema)
  .action(async ({ parsedInput, ctx }) => save({ ...parsedInput, id: Number(ctx.session.user.id) }))

/** Quitar acceso / Devolver acceso (#152): saves at once. */
export const setStaffAccessAction = staffAction
  .metadata({ permission: { user: ['ban'] } })
  .inputSchema(z.object({ id: staffId, on: z.boolean() }))
  .action(async ({ parsedInput, ctx }) =>
    setStaffAccess(Number(ctx.session.user.id), parsedInput.id, parsedInput.on),
  )

/** The role in the Acceso card: saves at once. */
export const setStaffRoleAction = staffAction
  .metadata({ permission: { user: ['set-role'] } })
  .inputSchema(z.object({ id: staffId, role: z.enum(['admin', 'guest']) }))
  .action(async ({ parsedInput, ctx }) =>
    setStaffRole(Number(ctx.session.user.id), parsedInput.id, parsedInput.role),
  )

/** Eliminar persona, after the confirm box. */
export const deleteStaffAction = staffAction
  .metadata({ permission: { user: ['delete'] } })
  .inputSchema(z.object({ id: staffId }))
  .action(async ({ parsedInput, ctx }) => deleteStaff(Number(ctx.session.user.id), parsedInput.id))
