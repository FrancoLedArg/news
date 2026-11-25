import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { RichText, type JSXConverters } from '@payloadcms/richtext-lexical/react'

import { asImage, UploadedImage } from '@/components/UploadedImage'
import type { BodyNode, layOutBody } from '@/lib/postBody'
import type { Image, QuestionBlock, QuoteBlock } from '@/payload-types'

export const paragraph =
  'text-[18px] leading-[1.7] text-pretty text-ink/90 lg:text-[20px] lg:leading-[1.68]'
const square = 'inline-block h-2.5 w-2.5 shrink-0 bg-hot'
const dropCap =
  'first-letter:float-left first-letter:mt-1.5 first-letter:mr-3 first-letter:font-display first-letter:text-[84px] first-letter:leading-[0.78] first-letter:text-hot'

type Props = {
  /** The part of the text to draw, from layOutBody. */
  nodes: BodyNode[]
  /** The whole text's layout, for the marks: drop cap, closing square, answer dash. */
  layout: ReturnType<typeof layOutBody>
}

/**
 * Part of a post's text in the round 3 look (blog-13): drop cap, subheadings, Pregunta with the red square and the
 * answer dash, Cita as the red "Textual" quote, inline photos with captions, and the closing square.
 */
export function PostText({ nodes, layout }: Props) {
  if (nodes.length === 0) return null
  const { first, last, answers } = layout

  const converters: JSXConverters = {
    paragraph: ({ node, nodesToJSX }) => (
      <p className={`${paragraph} ${node === first ? dropCap : ''}`}>
        {answers.has(node as BodyNode) && (
          <>
            <span aria-hidden="true" className="mr-2 text-ink/40">
              —
            </span>
            <span className="sr-only">Respuesta: </span>
          </>
        )}
        {nodesToJSX({ nodes: node.children })}
        {node === last && (
          <span
            aria-hidden="true"
            className="ml-2 inline-block h-3.5 w-3.5 bg-hot align-baseline"
          />
        )}
      </p>
    ),
    heading: ({ node, nodesToJSX }) => {
      const Tag = node.tag === 'h2' ? 'h2' : node.tag === 'h3' ? 'h3' : 'h4'
      return (
        <Tag
          className={`mt-8 text-balance ${Tag === 'h2' ? 'text-headline-sm lg:text-headline-md' : 'text-headline-xs'}`}
        >
          {nodesToJSX({ nodes: node.children })}
        </Tag>
      )
    },
    upload: ({ node }) => {
      const image = asImage(node.value as Image)
      if (!image) return null
      const caption = (node.fields as { caption?: string } | undefined)?.caption
      return (
        <figure className="my-6 xl:-mr-40">
          <div className="photocopy">
            <UploadedImage image={image} size="large" loading="lazy" className="h-auto w-full" />
          </div>
          {caption && (
            <figcaption className="mt-3 flex gap-2 text-[14px] leading-snug text-ink/80">
              <span aria-hidden="true" className={`${square} mt-[0.3em]`} />
              {caption}
            </figcaption>
          )}
        </figure>
      )
    },
    blocks: {
      question: ({ node }) => (
        <p className="mt-3 -mb-3 flex gap-3 font-display text-headline-xs leading-[1.3] tracking-[-0.005em]">
          <span aria-hidden="true" className={`${square} mt-[0.45em]`} />
          <span>
            <span className="sr-only">Pregunta: </span>
            {(node.fields as QuestionBlock).question}
          </span>
        </p>
      ),
      quote: ({ node }) => {
        const { quote, author } = node.fields as QuoteBlock
        return (
          <figure className="relative -mx-4 my-8 -rotate-1 bg-hot px-6 pt-12 pb-8 text-paper sm:mx-0 lg:px-12 lg:pt-14 lg:pb-10 xl:-mr-40">
            <span
              aria-hidden="true"
              className="sticker absolute -top-4 left-6 bg-marker! text-[16px] text-ink! lg:left-12"
            >
              Textual
            </span>
            <blockquote className="font-display text-headline-md text-balance lg:text-headline-lg">
              “{quote}”
            </blockquote>
            <figcaption className="rotulo mt-6 text-[12px] text-ink">— {author}</figcaption>
          </figure>
        )
      },
    },
  }

  return (
    <RichText
      data={{ root: { type: 'root', version: 1, children: nodes } } as SerializedEditorState}
      converters={({ defaultConverters }) => ({ ...defaultConverters, ...converters })}
      className="flex flex-col gap-6 [&_a]:underline"
    />
  )
}
