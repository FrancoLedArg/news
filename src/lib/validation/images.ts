import * as z from "zod";

import { text } from "./text";

export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxImageBytes = 15 * 1024 * 1024;

const altMaxLength = 300;
export const captionMaxLength = 300;

const alt = text
  .trim()
  .min(1, { error: "Escriba la descripción de la foto.", abort: true })
  .max(altMaxLength, {
    error: `La descripción puede tener hasta ${altMaxLength} caracteres.`,
  });

// What staff decide about a photo when they upload it.
export const photoSchema = z.object({
  alt,
  isCropping: z.boolean(),
  // How much it is enlarged, and its point under the middle of the frame, in shares of its width and height.
  view: z.object({ zoom: z.number(), x: z.number(), y: z.number() }),
});

export type PhotoValues = z.infer<typeof photoSchema>;

export type Size = { width: number; height: number };

// The shape of a post's photos: its cover and those in its text.
export const postPhotoShape: Size = { width: 16, height: 9 };

// The height, in whole pixels, that gives a width the shape of its space.
export function heightInShape(width: number, shape: Size) {
  return Math.max(1, Math.round((width * shape.height) / shape.width));
}

// Digits only: Number() also takes "", "0x10" and "1e1".
const pixels = z
  .string()
  .regex(/^\d{1,9}$/)
  .transform(Number);

// What comes with a photo's file. All of the crop box or none of it, so half a box is never saved as a whole photo.
export const uploadSchema = z.union([
  z.strictObject({ alt }),
  z
    .strictObject({
      alt,
      left: pixels,
      top: pixels,
      width: pixels.pipe(z.int().min(1)),
      height: pixels,
    })
    .refine(
      ({ width, height }) => height === heightInShape(width, postPhotoShape),
    ),
]);

// A saved photo, as the upload answers and as a form holds it.
export const imageSchema = z.object({
  id: z.int32().positive(),
  // Only the names the upload makes, so no address leads out of the media folder.
  filename: z
    .string()
    .max(50)
    .regex(/^[\da-f-]{36}\.webp$/),
  alt: z.string().max(altMaxLength),
});

export type SavedImage = z.infer<typeof imageSchema>;
