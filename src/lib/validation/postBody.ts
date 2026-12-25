import * as z from "zod";

import { captionMaxLength, imageSchema, type SavedImage } from "./images";
import { text } from "./text";

const maxLength = 100_000;
const maxSize = 1_000_000;

const captionError = `El epígrafe de una foto puede tener hasta ${captionMaxLength} caracteres.`;

const webAddressError =
  "Escriba una dirección que empiece con http:// o https://.";

// Normalized, so every browser and the server read the same address.
export const webAddressSchema = z
  .httpUrl({ normalize: true, error: webAddressError })
  // No user or password, which can pass one site off as another: https://known.com@other.com.
  .regex(/^https?:\/\/[^/@]+\//, { error: webAddressError });

// Each network's own hosts in full: its other ones, such as l.facebook.com, can lead anywhere.
const networks = {
  YouTube: /^(?:(?:www|m)\.)?youtube\.com$|^youtu\.be$/,
  Instagram: /^(?:www\.)?instagram\.com$/,
  X: /^(?:www\.)?x\.com$|^(?:(?:www|mobile)\.)?twitter\.com$/,
  // A language can stand for the www, as in es-la.facebook.com.
  Facebook: /^(?:(?:www|m|web|[a-z]{2}-[a-z]{2})\.)?facebook\.com$|^fb\.watch$/,
};

// Pages of theirs that send whoever opens them to any other site, also when written with codes for letters.
const wayOut = /^\/+(?:l\.php|redirect)(?![\w.-])|%(?:2e|[4-7][0-9a-f])/i;

// The network a video's or a post's link belongs to, and the link as every browser reads it: over https, which can be left out.
export function findEmbed(typed: string) {
  const address = typed.trim().replace(/^(?:https?:\/\/)?/i, "https://");
  // Two links pasted one after the other.
  if (/\s/.test(address)) return null;
  const { data: url } = webAddressSchema.safeParse(address);
  if (!url) return null;
  const { host, pathname } = new URL(url);
  const network = (Object.keys(networks) as (keyof typeof networks)[]).find(
    (name) => networks[name].test(host),
  );
  return network && !wayOut.test(pathname) ? { url, network } : null;
}

const textNode = z.object({
  type: z.literal("text"),
  text: text.default(""),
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
  // The cards. They are saved as staff left them: only publishing asks for complete ones.
  z.object({
    // Lexical has a "quote" of its own.
    type: z.literal("quote-card"),
    text: text.default(""),
    author: text.default(""),
  }),
  z.object({ type: z.literal("question"), text: text.default("") }),
  z.object({
    type: z.literal("embed"),
    url: text
      .overwrite((address) => findEmbed(address)?.url ?? address)
      .default(""),
  }),
  z.object({
    type: z.literal("photo"),
    // Whole, as the cover, so a card that is pasted or undone brings its photo along.
    image: imageSchema.nullable().default(null),
    caption: text.default(""),
  }),
]);

type Block = z.infer<typeof blockNode>;

export type CardType = Exclude<Block["type"], "paragraph" | "heading" | "list">;

// What staff see: a link's address stays out, and a card's fields count.
function countCharacters(block: Block) {
  switch (block.type) {
    case "quote-card":
      return block.text.length + block.author.length;
    case "question":
      return block.text.length;
    case "embed":
      return block.url.length;
    case "photo":
      return block.caption.length;
    default:
      return (
        block.type === "list"
          ? block.children.flatMap((item) => item.children)
          : block.children
      )
        .flatMap((node) => (node.type === "link" ? node.children : node))
        .reduce(
          (length, node) =>
            node.type === "text" ? length + node.text.length : length,
          0,
        );
  }
}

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
      root.children.reduce(
        (length, block) => length + countCharacters(block),
        0,
      ) <= maxLength,
    { error: "El texto puede tener hasta 100.000 caracteres." },
  )
  .refine(
    ({ root }) =>
      root.children.every(
        (block) =>
          block.type !== "photo" || block.caption.length <= captionMaxLength,
      ),
    { error: captionError },
  )
  .refine((body) => JSON.stringify(body).length <= maxSize, {
    error: "El texto tiene demasiados párrafos, enlaces o formatos.",
  });

type PhotoBlock = Extract<Block, { type: "photo" }>;

// As the database holds it: each photo by its ID only.
export type PostBody = {
  root: {
    type: "root";
    children: (
      | Exclude<Block, PhotoBlock>
      | { type: "photo"; imageId: number | null; caption: string }
    )[];
  };
};

export const emptyBody: PostBody = {
  root: { type: "root", children: [{ type: "paragraph", children: [] }] },
};

const filled = (error: string) => text.regex(/\S/, { error }).prefault("");

type CardFields = {
  text?: string;
  author?: string;
  url?: string;
  image?: SavedImage | null;
  caption?: string;
};

const completeCards: Record<CardType, z.ZodType<CardFields>> = {
  "quote-card": z.object({
    text: filled("Falta la frase."),
    author: filled("Falta quién lo dijo."),
  }),
  question: z.object({ text: filled("Falta la pregunta.") }),
  embed: z.object({
    url: text
      .refine((address) => findEmbed(address), {
        error: "Pegue un enlace de YouTube, Instagram, X o Facebook.",
      })
      .prefault(""),
  }),
  photo: z.object({
    image: imageSchema
      .nullable()
      .refine((image) => image, { error: "Falta la foto." })
      .prefault(null),
    caption: text.max(captionMaxLength, { error: captionError }).optional(),
  }),
};

// What a card still misses to be published, field by field. Nothing for the other blocks.
export function findCardErrors(block: { type: string } & CardFields) {
  const schemas: Partial<Record<string, z.ZodType<CardFields>>> = completeCards;
  const error = schemas[block.type]?.safeParse(block).error;
  return error ? z.flattenError(error).fieldErrors : {};
}
