import { $createLinkNode, LinkNode } from '@lexical/link'
import { $createListItemNode, $createListNode, ListItemNode, ListNode } from '@lexical/list'
import { $createHeadingNode, HeadingNode } from '@lexical/rich-text'
import { $createParagraphNode, $createTextNode, $getRoot, createEditor } from 'lexical'
import { describe, expect, it } from 'vitest'

import { safeBody } from '@/utils/postBody'

import { registerOnlyWhatTheSiteShows } from './onlyWhatTheSiteShows'
import { $createQuoteCardNode, QuoteCardNode } from './QuoteCard'

type Block = {
  type: string
  tag?: string
  listType?: string
  format?: string
  indent?: number
  children: { type: string; format?: number; style?: string; url?: string; text?: string }[]
}

/** An editor without a page, with the rule on, after `build` ran in one update. */
function run(build: () => void) {
  const editor = createEditor({
    nodes: [HeadingNode, ListNode, ListItemNode, LinkNode, QuoteCardNode],
    onError: (error) => {
      throw error
    },
  })
  registerOnlyWhatTheSiteShows(editor)
  editor.update(build, { discrete: true })
  const body = editor.getEditorState().toJSON()
  return { body, blocks: body.root.children as unknown as Block[] }
}

describe('only what the site shows (#169)', () => {
  it('keeps bold and italic and drops every other format and style', () => {
    const { body, blocks } = run(() => {
      const text = $createTextNode('subrayado y en negrita').setFormat(1 | 4 | 8)
      text.setStyle('color: red')
      $getRoot().append($createParagraphNode().append(text))
    })
    expect(blocks[0].children[0]).toMatchObject({ format: 1, style: '' })
    expect(safeBody.safeParse(body).success).toBe(true)
  })

  it('turns any heading into a Subtítulo (h2)', () => {
    const { blocks } = run(() => {
      $getRoot().append(
        $createHeadingNode('h1').append($createTextNode('Grande')),
        $createHeadingNode('h4').append($createTextNode('Chico')),
      )
    })
    expect(blocks.map((b) => b.tag)).toEqual(['h2', 'h2'])
  })

  it('unwraps links that are not http(s), keeping their text', () => {
    const { body, blocks } = run(() => {
      $getRoot().append(
        $createParagraphNode().append(
          $createLinkNode('mailto:a@b.com').append($createTextNode('escribanos')),
          $createLinkNode('/post/otra').append($createTextNode(' y otra')),
          $createLinkNode('https://botica.com.ar').append($createTextNode(' bien')),
        ),
      )
    })
    expect(blocks[0].children.map((n) => n.type)).toEqual(['text', 'link'])
    expect(blocks[0].children[0].text).toBe('escribanos y otra')
    expect(blocks[0].children[1].url).toBe('https://botica.com.ar')
    expect(safeBody.safeParse(body).success).toBe(true)
  })

  it('moves a card or a heading put in a list item to after the whole list', () => {
    const { body, blocks } = run(() => {
      const inner = $createListItemNode().append($createTextNode('dos'), $createQuoteCardNode())
      $getRoot().append(
        $createListNode('bullet').append(
          $createListItemNode().append($createTextNode('uno')),
          $createListItemNode().append($createListNode('bullet').append(inner)),
          $createListItemNode().append($createHeadingNode('h3').append($createTextNode('Título'))),
        ),
      )
    })
    expect(blocks[0].type).toBe('list')
    expect(blocks.slice(1).map((b) => b.type)).toEqual(expect.arrayContaining(['heading', 'quote']))
    expect(safeBody.safeParse(body).success).toBe(true)
  })

  it('makes a check list a bulleted list, and drops alignment and indent', () => {
    const { body, blocks } = run(() => {
      const paragraph = $createParagraphNode().append($createTextNode('centrado'))
      paragraph.setFormat('center')
      paragraph.setIndent(2)
      $getRoot().append(
        paragraph,
        $createListNode('check').append($createListItemNode().append($createTextNode('uno'))),
      )
    })
    expect(blocks[0]).toMatchObject({ format: '', indent: 0 })
    expect(blocks[1].listType).toBe('bullet')
    expect(safeBody.safeParse(body).success).toBe(true)
  })
})
