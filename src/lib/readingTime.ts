import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import {
  convertLexicalToPlaintext,
  type PlaintextConverters,
} from '@payloadcms/richtext-lexical/plaintext'

import type { QuestionBlock, QuoteBlock } from '../payload-types'

// The converter can't see inside blocks; spaces keep their words apart from the paragraphs'.
const converters: PlaintextConverters = {
  blocks: {
    question: ({ node }) => ` ${(node.fields as Partial<QuestionBlock>).question ?? ''} `,
    quote: ({ node }) => {
      const { quote, author } = node.fields as Partial<QuoteBlock>
      return ` ${quote ?? ''} ${author ?? ''} `
    },
  },
}

/** Minutes to read a post's text: words ÷ 200, at least 1 (#68). */
export function readingTime(body: unknown) {
  const text = body
    ? convertLexicalToPlaintext({ converters, data: body as SerializedEditorState })
    : ''
  const words = text.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}
