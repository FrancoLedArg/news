import * as z from "zod";

import { slugify } from "@/utils/slugify";

export const categoryIdSchema = z.coerce.number().pipe(z.int32().positive());

export const descriptionMaxLength = 160;

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Escriba el nombre.", abort: true })
    .max(60, {
      error: "El nombre puede tener hasta 60 caracteres.",
      abort: true,
    })
    .refine((name) => slugify(name) !== "", {
      error: "El nombre debe tener letras o números.",
    }),
  description: z
    .string()
    .trim()
    .max(descriptionMaxLength, {
      error: `La descripción puede tener hasta ${descriptionMaxLength} caracteres.`,
    }),
});

export type CategoryValues = z.infer<typeof categorySchema>;
