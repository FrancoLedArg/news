import type { ReactNode } from 'react'

import { Caption } from '@/components/Caption'
import { Photo } from '@/components/Photo'
import { type Image, imagesByIds, imageUrl } from '@/utils/db/images'
import { type BodyBlock, photoIds, safeBody } from '@/utils/postBody'

import { Embed } from './Embed'

type Node = { type: string; text?: string; format?: number; url?: string; children?: Node[] }

function inline(nodes: Node[] = []): ReactNode[] {
  return nodes.map((node, i) => {
    if (node.type === 'linebreak') return <br key={i} />
    if (node.type === 'link') {
      // Every link opens in a new tab, links to BOTICA too (#119).
      return (
        <a
          key={i}
          href={node.url}
          rel="noopener noreferrer"
          target="_blank"
          className="border-b-2 border-ink hover:bg-marker"
        >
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

// Bullets are small ink squares; numbers stay plain (#92, part A).
function list(node: Node & { listType?: string }, key: number) {
  const items = (node.children ?? []).map((item, i) => (
    <li
      key={i}
      className={
        node.listType === 'number'
          ? 'pl-[0.3em] marker:font-bold'
          : 'relative pl-[1.4em] before:absolute before:top-[0.62em] before:left-0.5 before:size-2 before:bg-ink'
      }
    >
      {inline(item.children)}
    </li>
  ))
  const lists = 'mb-[1.3em] grid gap-[0.5em] [&_&]:mt-[0.5em] [&_&]:mb-0'
  return node.listType === 'number' ? (
    <ol key={key} className={`${lists} list-decimal pl-[1.2em]`}>
      {items}
    </ol>
  ) : (
    <ul key={key} className={lists}>
      {items}
    </ul>
  )
}

function block(node: BodyBlock, key: number, photos: Map<number, Image>) {
  switch (node.type) {
    case 'paragraph':
      return (
        <p key={key} className="mb-[1.1em] text-pretty">
          {inline(node.children as Node[])}
        </p>
      )
    case 'heading':
      return (
        <h2 key={key} className="headline mt-[1.5em] mb-[0.55em] text-subhead">
          {inline(node.children as Node[])}
        </h2>
      )
    case 'list':
      return list(node as Node, key)
    case 'photo': {
      const image = photos.get(node.imageId)
      return (
        <figure key={key} className="my-[1.8em] grid gap-2.5">
          {/* A deleted image shows Photo's failed box. */}
          <Photo src={image && imageUrl(image)} alt={image?.alt ?? ''} loading="lazy" />
          <Caption caption={node.caption} credit={node.credit} />
        </figure>
      )
    }
    case 'embed':
      return <Embed key={key} url={node.url} />
    case 'quote':
      return (
        <figure key={key} className="my-[1.6em] border-l-6 border-ink pl-6">
          <blockquote className="headline mb-3 text-subhead leading-[1.1]">
            «{node.text}»
          </blockquote>
          <figcaption className="label text-meta text-muted">{node.author}</figcaption>
        </figure>
      )
    case 'question':
      return (
        <p key={key} className="mt-[1.6em] mb-[0.5em] font-bold">
          {node.text}
        </p>
      )
  }
}

/**
 * A post's text on the site (#169), with the #92 part A look: 680px wide at most, `text-body`, 1.65 lines. Loads its
 * photos in one query. Each part is checked on its own, so a part that fails the safety check is skipped and the rest
 * still shows.
 */
export async function PostText({ body, className = '' }: { body: unknown; className?: string }) {
  const parts = (body as { root?: { children?: unknown } } | null)?.root?.children
  const blocks = (Array.isArray(parts) ? parts : []).flatMap((part) => {
    const parsed = safeBody.safeParse({ root: { type: 'root', children: [part] } })
    return parsed.success ? parsed.data.root.children : []
  })
  const photos = new Map((await imagesByIds(photoIds(body))).map((image) => [image.id, image]))
  return (
    <div className={`max-w-[680px] text-body leading-[1.65] ${className}`}>
      {blocks.map((node, i) => block(node, i, photos))}
    </div>
  )
}
