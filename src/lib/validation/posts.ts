import * as z from "zod";

export const postIdSchema = z.coerce.number().pipe(z.int32().positive());

export const titleMaxLength = 80;
export const summaryMaxLength = 200;
export const maxCategories = 20;

// PostgreSQL refuses a NUL and half an emoji, which a pasted text can carry.
const text = z
  .string()
  .overwrite((value) => value.replace(/\0|\p{Surrogate}/gu, ""));

// A draft may leave everything empty; only publishing asks for more.
export const postSchema = z.object({
  title: text.trim().max(titleMaxLength, {
    error: `El título puede tener hasta ${titleMaxLength} caracteres.`,
  }),
  summary: text.trim().max(summaryMaxLength, {
    error: `La bajada puede tener hasta ${summaryMaxLength} caracteres.`,
  }),
  body: text.trim().max(100_000, {
    error: "El texto puede tener hasta 100.000 caracteres.",
  }),
  categoryIds: z.array(z.int32().positive()).max(maxCategories, {
    error: `Una nota puede tener hasta ${maxCategories} categorías.`,
  }),
});

export type PostValues = z.infer<typeof postSchema>;

// Who had the page open, to tell when someone else has logged in since.
export const autosaveSchema = postSchema.extend({
  staffId: z.int32().positive(),
});

export type AutosaveValues = z.infer<typeof autosaveSchema>;

export function missingToPublish({ title, summary, categoryIds }: PostValues) {
  return [
    ...(title.trim() === "" ? (["title"] as const) : []),
    ...(summary.trim() === "" ? (["summary"] as const) : []),
    ...(categoryIds.length === 0 ? (["categoryIds"] as const) : []),
  ];
}
