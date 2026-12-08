import * as z from 'zod'

import { dbId } from '@/utils/dbId'

/** The Staff form and Mi cuenta (#181), checked in the browser and again in the action. No `id` = a new person. */
export const staffFormSchema = z.object({
  id: dbId.optional(),
  name: z.string().trim().min(1, 'Escriba el nombre.').max(120, 'Use 120 letras como máximo.'),
  email: z
    .string()
    .trim()
    .min(1, 'Escriba el correo.')
    .pipe(z.email('Escriba un correo válido, como nombre@ejemplo.com.').max(254)),
})

export const emailTakenMessage = 'Ya hay una persona con ese correo.'
