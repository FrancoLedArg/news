import * as z from "zod";

import { slugify } from "@/utils/slugify";

import { text } from "./text";

// The category that takes the deleted one's posts; none when it has no posts.
export const deleteCategorySchema = z.object({
  moveToId: z.int32().positive().nullable(),
});

export type DeleteCategoryValues = z.infer<typeof deleteCategorySchema>;

export const descriptionMaxLength = 160;

export const categorySchema = z.object({
  name: text
    .trim()
    .min(1, { error: "Escriba el nombre.", abort: true })
    .max(60, {
      error: "El nombre puede tener hasta 60 caracteres.",
      abort: true,
    })
    .refine((name) => slugify(name) !== "", {
      error: "El nombre debe tener letras o números.",
    }),
  description: text.trim().max(descriptionMaxLength, {
    error: `La descripción puede tener hasta ${descriptionMaxLength} caracteres.`,
  }),
});

export type CategoryValues = z.infer<typeof categorySchema>;
