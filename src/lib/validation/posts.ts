import * as z from "zod";

import { slugify } from "@/utils/slugify";

import { captionMaxLength, imageSchema } from "./images";
import { findCardErrors, postBodySchema } from "./postBody";
import { text } from "./text";

// As many as the Papelera shows at once, so one request can act on all of them.
export const maxTrashedPosts = 1000;

export const postIdsSchema = z
  .array(z.int32().positive())
  .min(1)
  .max(maxTrashedPosts);

export const titleMaxLength = 80;
export const summaryMaxLength = 200;
export const maxCategories = 20;

// A draft may leave everything empty; only publishing asks for more.
export const postSchema = z.object({
  title: text.trim().max(titleMaxLength, {
    error: `El título puede tener hasta ${titleMaxLength} caracteres.`,
  }),
  summary: text.trim().max(summaryMaxLength, {
    error: `La bajada puede tener hasta ${summaryMaxLength} caracteres.`,
  }),
  cover: imageSchema.nullable(),
  caption: text.trim().max(captionMaxLength, {
    error: `El epígrafe puede tener hasta ${captionMaxLength} caracteres.`,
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
  // With its name, which nobody can guess, so another draft's photo is never reached by counting.
  cover: imageSchema.pick({ id: true, filename: true }).nullable(),
});

export type AutosaveValues = z.input<typeof autosaveSchema>;

// What a save answers when it could not keep all it was sent: the photos it left out of the text, and the categories or the cover the post has now instead.
export const saveAnswerSchema = z.object({
  refusedPhotos: z.array(z.int32()).optional(),
  categoryIds: postSchema.shape.categoryIds.optional(),
  cover: imageSchema.nullable().optional(),
});

export type SaveAnswer = z.infer<typeof saveAnswerSchema>;

// What a post needs to be published, in the order of the form.
export const publishParts = {
  title: "Título",
  summary: "Bajada",
  categoryIds: "Una categoría",
  cover: "Foto de portada",
  body: "Fotos y citas del texto completas",
};

export type PublishPart = keyof typeof publishParts;

export function missingToPublish({
  title,
  summary,
  categoryIds,
  cover,
  body,
}: PostValues) {
  const missing: PublishPart[] = [];
  // The address is made from the title, so signs alone are not enough.
  if (slugify(title) === "" || !postSchema.shape.title.safeParse(title).success)
    missing.push("title");
  if (
    summary.trim() === "" ||
    !postSchema.shape.summary.safeParse(summary).success
  )
    missing.push("summary");
  if (categoryIds.length === 0) missing.push("categoryIds");
  if (!cover) missing.push("cover");
  const isComplete = body.root.children.every(
    (block) => Object.keys(findCardErrors(block)).length === 0,
  );
  if (!isComplete) missing.push("body");
  return missing;
}
