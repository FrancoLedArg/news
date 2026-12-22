import * as z from "zod";

import { text } from "./text";

export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxImageBytes = 15 * 1024 * 1024;

const altMaxLength = 300;

// What staff write about a photo when they upload it.
export const photoSchema = z.object({
  alt: text
    .trim()
    .min(1, { error: "Escriba la descripción de la foto.", abort: true })
    .max(altMaxLength, {
      error: `La descripción puede tener hasta ${altMaxLength} caracteres.`,
    }),
});

export type PhotoValues = z.infer<typeof photoSchema>;

// A saved photo, as the upload answers and as a form holds it.
export const imageSchema = z.object({
  id: z.int32().positive(),
  filename: z.string().max(50),
  alt: z.string().max(altMaxLength),
});

export type SavedImage = z.infer<typeof imageSchema>;
