import * as z from 'zod'

/** The photo window's description (#168): required, at most 1000 letters. */
export const imageAlt = z.string().trim().min(1, 'Falta la descripción.').max(1000)

/** A part of the image in whole pixels, as staff see it (turned the right way up). */
export const cropBox = z.object({
  left: z.number().int().nonnegative(),
  top: z.number().int().nonnegative(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
})

export type CropBox = z.output<typeof cropBox>
