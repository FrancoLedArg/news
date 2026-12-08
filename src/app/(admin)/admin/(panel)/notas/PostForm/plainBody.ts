// shortcut: the post text as a plain text box (paragraphs only) until the Lexical editor (#178) replaces this file.

type Node = { type: string; text?: string; format?: number; children?: Node[] }

const text = (value: string) => ({
  type: 'text',
  version: 1,
  text: value,
  format: 0,
  detail: 0,
  mode: 'normal',
  style: '',
})
const block = { version: 1, direction: null, format: '', indent: 0 }

/** The box's text as Lexical's saved JSON: a paragraph per block of lines, single line breaks kept. */
export function textToBody(value: string) {
  const paragraphs = value
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (paragraphs.length === 0) return null
  return {
    root: {
      ...block,
      type: 'root',
      children: paragraphs.map((p) => ({
        ...block,
        type: 'paragraph',
        textFormat: 0,
        textStyle: '',
        children: p
          .split('\n')
          .flatMap((line, i) => [
            ...(i > 0 ? [{ type: 'linebreak', version: 1 }] : []),
            text(line),
          ]),
      })),
    },
  }
}

const blocks = (body: unknown): Node[] =>
  (body as { root?: { children?: Node[] } } | null)?.root?.children ?? []

/** True when the box can show the whole text: plain paragraphs, no cards, lists, links or bold. */
export const isPlain = (body: unknown) =>
  blocks(body).every(
    (b) =>
      b.type === 'paragraph' &&
      (b.children ?? []).every((n) => n.type === 'linebreak' || (n.type === 'text' && !n.format)),
  )

/** A saved text back into the box. */
export const bodyToText = (body: unknown) =>
  blocks(body)
    .map((b) =>
      (b.children ?? []).map((n) => (n.type === 'linebreak' ? '\n' : (n.text ?? ''))).join(''),
    )
    .join('\n\n')
