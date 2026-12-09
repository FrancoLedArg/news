'use client'

import { $create, DecoratorNode, type NodeKey, nodeSchema, stringValue, withField } from 'lexical'
import type { ReactNode } from 'react'

import { missing } from '@/utils/postBody'

import { CardField, CardFrame, cardDOM, useCardField } from '../Card'

const schema = nodeSchema<QuestionCardNode>()({
  text: withField(stringValue(), { field: '__text' }),
})

/** Pregunta (#120 2): saved as `{ type: 'question', text }` (#169); the answer is the normal text under it. */
export class QuestionCardNode extends DecoratorNode<ReactNode> {
  __text = ''

  $config() {
    return this.config('question', { extends: DecoratorNode, json: schema })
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
    return <QuestionCard nodeKey={this.__key} text={this.__text} />
  }
}

export const $createQuestionCardNode = () => $create(QuestionCardNode)

function QuestionCard({ nodeKey, text }: { nodeKey: NodeKey; text: string }) {
  const set = useCardField(nodeKey)
  return (
    <CardFrame nodeKey={nodeKey} name="Pregunta">
      <CardField
        label="Pregunta"
        value={text}
        onChange={(value) => set('__text', value)}
        required
        error={!text.trim() && missing.question}
      />
    </CardFrame>
  )
}
