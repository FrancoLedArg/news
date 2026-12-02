import type {
  DefaultNodeTypes,
  SerializedAutoLinkNode,
  SerializedBlockNode,
  SerializedLinkNode,
} from '@payloadcms/richtext-lexical'
import { type JSXConverter, RichText } from '@payloadcms/richtext-lexical/react'
import type { ComponentProps } from 'react'

import { asImage, UploadedImage } from '@/components/UploadedImage'
import { embedNetwork } from '@/lib/links'
import type { Image } from '@/payload-types'

type Blocks =
  | { blockType: 'embed'; url: string }
  | { blockType: 'quote'; text: string; author: string }
  | { blockType: 'question'; text: string }

type Block<T extends Blocks['blockType']> = JSXConverter<
  SerializedBlockNode<Extract<Blocks, { blockType: T }>>
>

// Every link opens in a new tab, links to BOTICA too (#119).
const link: JSXConverter<SerializedAutoLinkNode | SerializedLinkNode> = ({ node, nodesToJSX }) => (
  <a href={node.fields.url ?? ''} rel="noopener noreferrer" target="_blank">
    {nodesToJSX({ nodes: node.children })}
  </a>
)

// shortcut: embeds show as a plain link to the network; the #87 post page draws the real video or post.
const embed: Block<'embed'> = ({ node }) => (
  <p>
    <a href={node.fields.url} rel="noopener noreferrer" target="_blank">
      Ver en {embedNetwork(node.fields.url) ?? 'la red social'}
    </a>
  </p>
)

const quote: Block<'quote'> = ({ node }) => (
  <blockquote className="border-l-4 border-neutral-900 pl-4">
    <p className="text-xl font-bold">«{node.fields.text}»</p>
    <p className="mt-2 text-xs font-bold tracking-wider text-neutral-500 uppercase">
      {node.fields.author}
    </p>
  </blockquote>
)

const question: Block<'question'> = ({ node }) => <p className="font-bold">{node.fields.text}</p>

type Upload = Extract<DefaultNodeTypes, { type: 'upload' }> & {
  fields?: { caption?: string; credit?: string } | null
}

// A photo in the text keeps its own shape, with the caption and credit saved for this post (#107).
const upload: JSXConverter<Upload> = ({ node }) => {
  const image = asImage(node.value as Image)
  if (!image) return null
  const { caption, credit } = node.fields ?? {}
  return (
    <figure>
      <UploadedImage image={image} size="large" loading="lazy" className="h-auto w-full" />
      {(caption || credit) && (
        <figcaption className="mt-2 text-sm text-neutral-600">
          {caption} {credit && <span className="text-neutral-500">{credit}</span>}
        </figcaption>
      )}
    </figure>
  )
}

/** A post's Texto on the site. */
export function PostText(props: Pick<ComponentProps<typeof RichText>, 'data' | 'className'>) {
  return (
    <RichText
      {...props}
      converters={({ defaultConverters }) => ({
        ...defaultConverters,
        link,
        autolink: link,
        upload,
        blocks: { embed, quote, question },
      })}
    />
  )
}
