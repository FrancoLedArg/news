import * as z from 'zod'

import { embedNetwork } from './links'

/**
 * A post's text (`posts.body` and the body inside `draft`): Lexical's saved JSON, with our four cards (#169).
 * Everyone reads the text through this file: the editor's footer, the save checks, the site and the nightly image
 * clean-up. A change here gets a second-agent review first (#171).
 *
 * - `safeBody`: checked on every save, autosave included. Only our parts, links only `http(s)://`.
 *   The photo IDs must also exist: the save function checks `photoIds(body)` against `images`.
 * - `completeBody`: checked on Publicar. Each card has what the site needs, with the "Falta" words of #169.
 */

/** True for an address the text may link to: only `http://` and `https://` (#169). The editor uses it too. */
export const isWebLink = (url: string) => /^https?:\/\//i.test(url) && URL.canParse(url)
export const webLinkMessage = 'Use una dirección que empiece con http:// o https://.'

const httpLink = z.string().refine(isWebLink, { message: webLinkMessage })

// Lexical's own bookkeeping fields (version, direction, indent…) stay; the fields that matter are checked.
const textNode = z.looseObject({
  type: z.literal('text'),
  text: z.string(),
  // Bold is 1 and italic is 2: every other format is dropped by the editor (#169).
  format: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).optional(),
})
const lineBreak = z.looseObject({ type: z.literal('linebreak') })
// Lexical makes a tab node when plain text with a tab is pasted; the site shows it as the tab character.
const tab = z.looseObject({ type: z.literal('tab'), text: z.string() })
const link = z.looseObject({
  type: z.literal('link'),
  url: httpLink,
  children: z.array(z.union([textNode, lineBreak, tab])),
})
const inline = z.discriminatedUnion('type', [textNode, lineBreak, tab, link])

const paragraph = z.looseObject({ type: z.literal('paragraph'), children: z.array(inline) })
const heading = z.looseObject({
  type: z.literal('heading'),
  tag: z.literal('h2'), // Subtítulo; any other heading becomes h2 in the editor
  children: z.array(inline),
})
const listItem = z.looseObject({
  type: z.literal('listitem'),
  get children() {
    return z.array(z.union([inline, list]))
  },
})
const list = z.looseObject({
  type: z.literal('list'),
  listType: z.enum(['bullet', 'number']),
  children: z.array(listItem),
})

// The cards save their fields flat on the node (#169). Empty fields are fine until Publicar.
const photo = z.looseObject({
  type: z.literal('photo'),
  imageId: z.number().int().positive(),
  caption: z.string().optional(),
  credit: z.string().optional(),
})
// Empty while writing; Publicar then asks for one of the four networks.
const embed = z.looseObject({ type: z.literal('embed'), url: z.union([z.literal(''), httpLink]) })
const quote = z.looseObject({ type: z.literal('quote'), text: z.string(), author: z.string() })
const question = z.looseObject({ type: z.literal('question'), text: z.string() })

const block = z.discriminatedUnion('type', [
  paragraph,
  heading,
  list,
  photo,
  embed,
  quote,
  question,
])

export const safeBody = z.looseObject({
  root: z.looseObject({ type: z.literal('root'), children: z.array(block) }),
})
export type PostBody = z.infer<typeof safeBody>
export type BodyBlock = z.infer<typeof block>

/** The "Falta" words for each card field (#169). */
export const missing = {
  quoteText: 'Falta la frase.',
  quoteAuthor: 'Falta quién lo dijo.',
  question: 'Falta la pregunta.',
  embed: 'Pegue un enlace de YouTube, Instagram, X o Facebook.',
} as const

export const completeBody = safeBody.superRefine((body, ctx) => {
  body.root.children.forEach((node, i) => {
    const flag = (message: string, field: string) =>
      ctx.addIssue({ code: 'custom', message, path: ['root', 'children', i, field] })
    if (node.type === 'quote') {
      if (!node.text.trim()) flag(missing.quoteText, 'text')
      if (!node.author.trim()) flag(missing.quoteAuthor, 'author')
    }
    if (node.type === 'question' && !node.text.trim()) flag(missing.question, 'text')
    if (node.type === 'embed' && !embedNetwork(node.url)) flag(missing.embed, 'url')
  })
})

/** Every node of a saved text, at any depth. Anything that is not a text yields nothing. */
function* nodes(body: unknown): Generator<Record<string, unknown>> {
  const walk = function* (node: unknown): Generator<Record<string, unknown>> {
    if (!node || typeof node !== 'object') return
    const n = node as Record<string, unknown>
    yield n
    if (Array.isArray(n.children)) for (const child of n.children) yield* walk(child)
  }
  yield* walk((body as { root?: unknown } | null | undefined)?.root)
}

const wordsIn = (text: unknown) =>
  typeof text === 'string' ? text.split(/\s+/).filter(Boolean).length : 0

/** The words readers read: the text, plus the words of Cita and Pregunta cards. Captions don't count. */
export function countWords(body: unknown) {
  let count = 0
  for (const node of nodes(body)) {
    if (node.type === 'text' || node.type === 'question') count += wordsIn(node.text)
    if (node.type === 'quote') count += wordsIn(node.text) + wordsIn(node.author)
  }
  return count
}

/** The images the text's Foto cards show, each once: the nightly clean-up keeps them (#168). */
export function photoIds(body: unknown) {
  const ids = new Set<number>()
  for (const node of nodes(body)) {
    if (node.type === 'photo' && Number.isInteger(node.imageId)) ids.add(node.imageId as number)
  }
  return [...ids]
}
