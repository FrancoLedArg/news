import * as z from "zod";

import { slugify } from "@/utils/slugify";

// Plain digits only: a post has one address, and its actions are sent only from there.
export const postIdSchema = z.coerce
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.int32());

// As many as the Papelera shows at once, so one request can act on all of them.
export const maxTrashedPosts = 1000;

export const postIdsSchema = z
  .array(z.int32().positive())
  .min(1)
  .max(maxTrashedPosts);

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

// What a post needs to be published, in the order of the form.
export const publishParts = {
  title: "Título",
  summary: "Bajada",
  categoryIds: "Una categoría",
};

export type PublishPart = keyof typeof publishParts;

export function missingToPublish({ title, summary, categoryIds }: PostValues) {
  const missing: PublishPart[] = [];
  // The address is made from the title, so signs alone are not enough.
  if (slugify(title) === "") missing.push("title");
  if (summary.trim() === "") missing.push("summary");
  if (categoryIds.length === 0) missing.push("categoryIds");
  return missing;
}
