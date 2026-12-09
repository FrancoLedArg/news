'use client'

import { $create, DecoratorNode, type NodeKey, nodeSchema, stringValue, withField } from 'lexical'
import type { ReactNode } from 'react'

import { missing } from '@/utils/postBody'

import { CardField, CardFrame, cardDOM, useCardField } from '../Card'

const schema = nodeSchema<QuoteCardNode>()({
  text: withField(stringValue(), { field: '__text' }),
  author: withField(stringValue(), { field: '__author' }),
})

/** Cita (#120 1A): saved as `{ type: 'quote', text, author }` (#169); both are needed to publish. */
export class QuoteCardNode extends DecoratorNode<ReactNode> {
  __text = ''
  __author = ''

  $config() {
    return this.config('quote', { extends: DecoratorNode, json: schema })
  }
  createDOM() {
    return cardDOM()
  }
  updateDOM() {
    return false
  }
  isInline() {
    return false
  }
  decorate() {
    return <QuoteCard nodeKey={this.__key} text={this.__text} author={this.__author} />
  }
}

export const $createQuoteCardNode = () => $create(QuoteCardNode)

function QuoteCard({ nodeKey, text, author }: { nodeKey: NodeKey; text: string; author: string }) {
  const set = useCardField(nodeKey)
  return (
    <CardFrame nodeKey={nodeKey} name="Cita">
      <CardField
        label="Frase"
        multiline
        value={text}
        onChange={(value) => set('__text', value)}
        required
        error={!text.trim() && missing.quoteText}
      />
      <CardField
        label="Quién lo dijo"
        value={author}
        onChange={(value) => set('__author', value)}
        required
        error={!author.trim() && missing.quoteAuthor}
      />
    </CardFrame>
  )
}
