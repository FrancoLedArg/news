'use server'

import * as z from 'zod'

import { staffAction } from '@/lib/safeAction'
import { maxUploadBytes, saveImage } from '@/utils/db/images'
import { cropBox, imageAlt } from '@/utils/imageInput'

/** The photo window's form: the file, the description and, when staff crop, the box as JSON. */
const upload = z.preprocess(
  (form) => (form instanceof FormData ? Object.fromEntries(form) : form),
  z.object({
    file: z.file().max(maxUploadBytes),
    alt: imageAlt,
    crop: z
      .string()
      .optional()
      .transform((json, ctx) => {
        if (!json) return undefined
        try {
          return cropBox.parse(JSON.parse(json))
        } catch {
          ctx.addIssue({ code: 'custom', message: 'El recorte no es válido.' })
          return z.NEVER
        }
      }),
  }),
)

/**
 * The upload (#168): any logged-in staff member. The image is saved as soon as staff press Guardar in the photo
 * window, before the post or block is saved. Answers the image; a refusal's reason (in Spanish) comes back as the action's error.
 */
export const uploadImage = staffAction
  .metadata({ permission: {} })
  .inputSchema(upload)
  .action(async ({ parsedInput: { file, alt, crop } }) => ({
    image: await saveImage({ file: Buffer.from(await file.arrayBuffer()), alt, crop }),
  }))
