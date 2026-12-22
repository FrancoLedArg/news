import * as z from "zod";

import { slugify } from "@/utils/slugify";

import { cleanText, postBodySchema } from "./postBody";

export const postIdSchema = z.coerce.number().pipe(z.int32().positive());

export const titleMaxLength = 80;
export const summaryMaxLength = 200;
export const maxCategories = 20;

// A draft may leave everything empty; only publishing asks for more.
export const postSchema = z.object({
  title: cleanText.trim().max(titleMaxLength, {
    error: `El título puede tener hasta ${titleMaxLength} caracteres.`,
  }),
  summary: cleanText.trim().max(summaryMaxLength, {
    error: `La bajada puede tener hasta ${summaryMaxLength} caracteres.`,
  }),
  body: postBodySchema,
  categoryIds: z.array(z.int32().positive()).max(maxCategories, {
    error: `Una nota puede tener hasta ${maxCategories} categorías.`,
  }),
});

// What the form holds, not what is stored: the editor leaves out of the text what Lexical has as default.
export type PostValues = z.input<typeof postSchema>;

// Who had the page open, to tell when someone else has logged in since.
export const autosaveSchema = postSchema.extend({
  staffId: z.int32().positive(),
});

export type AutosaveValues = z.input<typeof autosaveSchema>;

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
