import { LinkNode } from '@lexical/link'
import { ListItemNode, ListNode } from '@lexical/list'
import { HeadingNode } from '@lexical/rich-text'
import { $createParagraphNode, $createTextNode, $getRoot, createEditor } from 'lexical'
import { describe, expect, it } from 'vitest'

import { completeBody, missing, photoIds, safeBody } from '@/utils/postBody'

import { $createPhotoCardNode, PhotoCardNode } from './PhotoCard'
import { $createQuestionCardNode, QuestionCardNode } from './QuestionCard'
import { $createQuoteCardNode, QuoteCardNode } from './QuoteCard'
import { $createVideoCardNode, VideoCardNode } from './VideoCard'

const editor = () =>
  createEditor({
    nodes: [
      HeadingNode,
      ListNode,
      ListItemNode,
      LinkNode,
      PhotoCardNode,
      VideoCardNode,
      QuoteCardNode,
      QuestionCardNode,
    ],
    onError: (error) => {
      throw error
    },
  })

describe('the cards’ saved JSON (#169)', () => {
  const writer = editor()
  writer.update(
    () => {
      $getRoot().append(
        $createParagraphNode().append($createTextNode('Llovió.')),
        $createPhotoCardNode(7),
        $createVideoCardNode(),
        $createQuoteCardNode(),
        $createQuestionCardNode(),
      )
    },
    { discrete: true },
  )
  const body = writer.getEditorState().toJSON()

  it('saves each card with its fields flat on the node, as the site reads them', () => {
    expect(body.root.children.slice(1)).toEqual([
      { type: 'photo', version: 1, imageId: 7, caption: '', credit: '' },
      { type: 'embed', version: 1, url: '' },
      { type: 'quote', version: 1, text: '', author: '' },
      { type: 'question', version: 1, text: '' },
    ])
    expect(photoIds(body)).toEqual([7])
  })

  it('passes the save check while empty, and Publicar asks for every empty card field', () => {
    expect(safeBody.safeParse(body).success).toBe(true)
    const result = completeBody.safeParse(body)
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      missing.embed,
      missing.quoteText,
      missing.quoteAuthor,
      missing.question,
    ])
  })

  it('opens a saved text again exactly as it was saved', () => {
    const reader = editor()
    reader.setEditorState(reader.parseEditorState(JSON.stringify(body)))
    expect(reader.getEditorState().toJSON()).toEqual(body)
  })
})
