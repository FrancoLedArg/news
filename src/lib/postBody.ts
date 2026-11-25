import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

// How a post's text is laid out on its page (#69, round 3). Pure, so the admin preview can lay it out the same way.

export type BodyNode = {
  type: string
  version: number
  text?: string
  tag?: string
  children?: BodyNode[]
  fields?: Record<string, unknown> & { blockType?: string }
}

const isQuestion = (node: BodyNode | undefined) =>
  node?.type === 'block' && node.fields?.blockType === 'question'

// A paragraph with no words: the editor leaves these after images and at the end.
const isEmptyParagraph = (node: BodyNode) =>
  node.type === 'paragraph' &&
  !node.children?.some((child) => child.type !== 'text' || child.text?.trim())

/**
 * The text split where the banner goes, plus the nodes that get a mark:
 * - banner: before the first subheading or Pregunta, or after the 3rd paragraph, whichever comes first; at the
 *   end for short posts. `intro` is the text before it, `rest` the text after.
 * - `first` paragraph gets the drop cap, `last` the closing square, each of `answers` (the paragraph right after a
 *   Pregunta) the answer dash.
 * - `midRead`: where in `rest` phones get one small ad, near its middle but never right after a subheading or a
 *   Pregunta; undefined when `rest` is too short.
 */
export function layOutBody(body: SerializedEditorState | null | undefined) {
  const nodes = ((body?.root?.children ?? []) as BodyNode[]).filter((n) => !isEmptyParagraph(n))

  let at = nodes.length
  let paragraphs = 0
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    if (node.type === 'heading' || isQuestion(node)) {
      at = i
      break
    }
    if (node.type === 'paragraph' && ++paragraphs === 3) {
      at = i + 1
      break
    }
  }
  const intro = nodes.slice(0, at)
  const rest = nodes.slice(at)

  const paragraphNodes = nodes.filter((n) => n.type === 'paragraph')
  const answers = new Set(
    nodes.filter((n, i) => n.type === 'paragraph' && isQuestion(nodes[i - 1])),
  )

  let midRead: number | undefined = Math.floor(rest.length / 2)
  while (
    midRead < rest.length &&
    (isQuestion(rest[midRead - 1]) || rest[midRead - 1]?.type === 'heading')
  )
    midRead++
  if (midRead < 1 || midRead >= rest.length) midRead = undefined

  return {
    intro,
    rest,
    first: paragraphNodes[0],
    last: paragraphNodes.at(-1),
    answers,
    midRead,
  }
}
