import * as z from "zod";

const maxLength = 100_000;
const maxSize = 1_000_000;

// PostgreSQL refuses a NUL and half an emoji, which a pasted text can carry.
export const cleanText = z
  .string()
  .overwrite((value) => value.replace(/\0|\p{Surrogate}/gu, ""));

const webAddressError =
  "Escriba una dirección que empiece con http:// o https://.";

// Normalized, so every browser and the server read the same address.
export const webAddressSchema = z
  .httpUrl({ normalize: true, error: webAddressError })
  // No user or password, which can pass one site off as another: https://known.com@other.com.
  .regex(/^https?:\/\/[^/@]+\//, { error: webAddressError });

const textNode = z.object({
  type: z.literal("text"),
  text: cleanText.default(""),
  // Lexical adds up 1 for bold and 2 for italic; the next numbers are formats the site doesn't show.
  format: z.int().min(0).max(3).default(0),
});

const textNodes = [
  textNode,
  z.object({ type: z.literal("linebreak") }),
  z.object({ type: z.literal("tab") }),
] as const;

const linkNode = z.object({
  type: z.literal("link"),
  url: webAddressSchema,
  children: z.array(z.discriminatedUnion("type", textNodes)).default([]),
});

const inlineNodes = z
  .array(z.discriminatedUnion("type", [...textNodes, linkNode]))
  .default([]);

const blockNode = z.discriminatedUnion("type", [
  z.object({ type: z.literal("paragraph"), children: inlineNodes }),
  z.object({
    type: z.literal("heading"),
    tag: z.literal("h2"),
    children: inlineNodes,
  }),
  z.object({
    type: z.literal("list"),
    listType: z.enum(["bullet", "number"]).default("number"),
    start: z.int().default(1),
    children: z
      .array(
        z.object({
          type: z.literal("listitem"),
          value: z.int().default(1),
          children: inlineNodes,
        }),
      )
      .default([]),
  }),
]);

// A post's text as Lexical writes it, with only what the site shows. What Lexical leaves out because it is the default is filled in, so the same text is always stored the same way.
export const postBodySchema = z
  .object({
    root: z.object({
      type: z.literal("root"),
      // Lexical can't open a text without a paragraph.
      children: z.array(blockNode).min(1),
    }),
  })
  .refine(
    ({ root }) =>
      root.children
        .flatMap((block) =>
          block.type === "list"
            ? block.children.flatMap((item) => item.children)
            : block.children,
        )
        .flatMap((node) => (node.type === "link" ? node.children : node))
        .reduce(
          (length, node) =>
            node.type === "text" ? length + node.text.length : length,
          0,
        ) <= maxLength,
    { error: "El texto puede tener hasta 100.000 caracteres." },
  )
  .refine((body) => JSON.stringify(body).length <= maxSize, {
    error: "El texto tiene demasiados párrafos, enlaces o formatos.",
  });

export type PostBody = z.infer<typeof postBodySchema>;

export const emptyBody: PostBody = {
  root: { type: "root", children: [{ type: "paragraph", children: [] }] },
};
