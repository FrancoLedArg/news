import type { ReactNode } from 'react'

import { type BodyBlock, safeBody } from '@/utils/postBody'

// shortcut: paragraphs, Subtítulos, lists, bold, italic and links only; #162 rewrites this with the photo, video,
// Cita and Pregunta cards.

type Node = { type: string; text?: string; format?: number; url?: string; children?: Node[] }

function inline(nodes: Node[] = []): ReactNode[] {
  return nodes.map((node, i) => {
    if (node.type === 'linebreak') return <br key={i} />
    if (node.type === 'link') {
      // Every link opens in a new tab, links to BOTICA too (#119).
      return (
        <a key={i} href={node.url} rel="noopener noreferrer" target="_blank">
          {inline(node.children)}
        </a>
      )
    }
    if (node.type === 'list') return list(node, i)
    let text: ReactNode = node.text
    if (node.format && node.format & 1) text = <strong>{text}</strong>
    if (node.format && node.format & 2) text = <em>{text}</em>
    return <span key={i}>{text}</span>
  })
}

function list(node: Node & { listType?: string }, key: number) {
  const items = (node.children ?? []).map((item, i) => <li key={i}>{inline(item.children)}</li>)
  return node.listType === 'number' ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>
}

function block(node: BodyBlock, key: number) {
  if (node.type === 'paragraph') return <p key={key}>{inline(node.children as Node[])}</p>
  if (node.type === 'heading') return <h2 key={key}>{inline(node.children as Node[])}</h2>
  if (node.type === 'list') return list(node as Node, key)
  return null
}

/** A post's text on the site. A text that fails the safety check shows nothing. */
export function PostText({ body, className }: { body: unknown; className?: string }) {
  const parsed = safeBody.safeParse(body)
  if (!parsed.success) return null
  return <div className={className}>{parsed.data.root.children.map(block)}</div>
}
