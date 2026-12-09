import * as z from 'zod'

import { dbId } from '@/utils/dbId'
import { slugify } from '@/utils/slugify'

/** The category form's fields (#110), checked in the browser and again by src/utils/db/categories.ts. */
export const categoryInput = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Falta el nombre.')
    .refine((name) => slugify(name) !== '', 'El nombre necesita letras o números.'),
  description: z
    .string()
    .trim()
    .max(160, 'La descripción tiene más de 160 caracteres.')
    .default(''),
})

/** The admin form sends the same fields, plus the category's `id` when it exists (none = new). */
export const categoryFormInput = categoryInput.extend({ id: dbId.optional() })

export type CategoryInput = z.input<typeof categoryInput>
