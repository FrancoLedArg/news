// What a post needs before it can be published, so it looks right in every shape it moves through (#68, #69).
// Payload's field rules refuse the publish; this list is what the form shows as "Falta: …". Keep both in step.

export const titleMax = 80
export const summaryMax = 200
export const minPhotoWidth = 2000
export const maxHighlightWords = 4

type Node = { type?: string; fields?: Record<string, unknown>; children?: Node[] }

export type PostToCheck = {
  title?: string | null
  highlight?: string | null
  summary?: string | null
  coverImage?: unknown
  categories?: unknown[] | null
  body?: { root?: Node } | null
}

/** Why this Palabra resaltada can't go with this title, as a sentence; undefined when it can. */
export function highlightProblem(highlight: string, title: string | null | undefined) {
  const words = highlight.trim().split(/\s+/).filter(Boolean)
  if (words.length < 1 || words.length > maxHighlightWords)
    return `Use de 1 a ${maxHighlightWords} palabras.`
  const escaped = highlight.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Whole words only: "Centr" is not a word of "Central".
  if (!new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(title ?? ''))
    return 'Debe aparecer en el título tal como está escrita.'
}

/** Why this cover photo is too small, as a sentence; undefined when it is wide enough. */
export function photoProblem(width: number | null | undefined) {
  if (typeof width === 'number' && width < minPhotoWidth)
    return `Debe tener al menos ${minPhotoWidth} px de ancho; esta tiene ${width} px.`
}

/** A sentence made into the end of another: "Debe tener…" → "debe tener…". */
export const lowerFirst = (sentence: string) => `${sentence[0].toLowerCase()}${sentence.slice(1)}`

const tooLong = (text: string, max: number) =>
  text.length > max ? `Tiene ${text.length} caracteres; el máximo es ${max}.` : undefined

const blank = (value: unknown) => typeof value !== 'string' || !value.trim()

/** Why the Pregunta and Cita blocks in the text can't be published yet, as a sentence; undefined when they can. */
export function bodyProblem(body: PostToCheck['body']) {
  const blocks: Record<string, unknown>[] = []
  const walk = (node: Node) => {
    if (node.type === 'block' && node.fields) blocks.push(node.fields)
    node.children?.forEach(walk)
  }
  if (body?.root) walk(body.root)
  if (blocks.some((b) => b.blockType === 'question' && blank(b.question)))
    return 'Cada Pregunta necesita la pregunta.'
  if (blocks.some((b) => b.blockType === 'quote' && (blank(b.quote) || blank(b.author))))
    return 'Cada Cita necesita la frase y quién la dijo.'
}

/** The post fields a missing item can be about. */
export type PostField = 'title' | 'highlight' | 'summary' | 'coverImage' | 'categories' | 'body'

/** One thing a post still needs: the field, and what the form shows ("Label" or "Label: what is wrong"). */
export type Missing = { field: PostField; text: string }

/**
 * Everything a post still needs before it can be published, in Spanish and in form order. Empty when the post is
 * complete. `coverWidth` is the cover photo's width in pixels, when known.
 */
export function missingForPublish(post: PostToCheck, coverWidth?: number | null): Missing[] {
  const item = (field: PostField, label: string, filled: unknown, problem?: string) =>
    !filled
      ? [{ field, text: label }]
      : problem
        ? [{ field, text: `${label}: ${lowerFirst(problem)}` }]
        : []
  const { title, highlight, summary } = post
  return [
    ...item('title', 'Título', title, title ? tooLong(title, titleMax) : undefined),
    ...item(
      'highlight',
      'Palabra resaltada',
      highlight,
      highlight ? highlightProblem(highlight, title) : undefined,
    ),
    ...item('summary', 'Bajada', summary, summary ? tooLong(summary, summaryMax) : undefined),
    ...item('coverImage', 'Imagen principal', post.coverImage, photoProblem(coverWidth)),
    ...item('categories', 'Categorías', post.categories?.length),
    ...item('body', 'Texto', true, bodyProblem(post.body)),
  ]
}
