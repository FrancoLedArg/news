type Node = { text?: unknown; children?: Node[] }

const words = (node: Node): number =>
  (typeof node.text === 'string' ? node.text.split(/\s+/).filter(Boolean).length : 0) +
  (node.children ?? []).reduce((sum, child) => sum + words(child), 0)

/** Minutes to read a post's Texto (Lexical JSON), at 200 words a minute; at least 1. */
export function readingMinutes(body: unknown) {
  const root = (body as { root?: Node } | null)?.root
  return Math.max(1, Math.ceil((root ? words(root) : 0) / 200))
}
