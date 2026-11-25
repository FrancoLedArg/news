// What a post needs before it can be published, so it looks right in every shape it moves through (#68, #69).
// Payload's field rules refuse the publish; this list is what the form shows as "Falta: …". Keep both in step.

export const titleMax = 80
export const summaryMax = 200
export const minPhotoWidth = 2000
const maxHighlightWords = 4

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

/**
 * Everything a post still needs before it can be published, in Spanish and in form order:
 * the field's label alone when it is empty, or "Label: what is wrong". Empty when the post is complete.
 * `coverWidth` is the cover photo's width in pixels, when known.
 */
export function missingForPublish(post: PostToCheck, coverWidth?: number | null): string[] {
  const item = (label: string, filled: unknown, problem?: string) =>
    !filled ? [label] : problem ? [`${label}: ${problem[0].toLowerCase()}${problem.slice(1)}`] : []
  const { title, highlight, summary } = post
  return [
    ...item('Título', title, title ? tooLong(title, titleMax) : undefined),
    ...item(
      'Palabra resaltada',
      highlight,
      highlight ? highlightProblem(highlight, title) : undefined,
    ),
    ...item('Bajada', summary, summary ? tooLong(summary, summaryMax) : undefined),
    ...item('Imagen principal', post.coverImage, photoProblem(coverWidth)),
    ...item('Categorías', post.categories?.length),
    ...item('Texto', true, bodyProblem(post.body)),
  ]
}
