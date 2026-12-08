import { LinkNode } from '@lexical/link'
import { $isListNode, ListItemNode, ListNode } from '@lexical/list'
import {
  BOLD_STAR,
  HEADING,
  ITALIC_STAR,
  ORDERED_LIST,
  registerMarkdownShortcuts,
  UNORDERED_LIST,
} from '@lexical/markdown'
import { HeadingNode, registerRichText } from '@lexical/rich-text'
import {
  $isDecoratorNode,
  $isElementNode,
  COMMAND_PRIORITY_HIGH,
  defineExtension,
  FORMAT_TEXT_COMMAND,
  type LexicalEditor,
  type LexicalNode,
  mergeRegister,
  ParagraphNode,
  TextNode,
} from 'lexical'

import { isWebLink } from '@/utils/links'

// Bold is 1 and italic is 2 in Lexical's text format bits.
const boldAndItalic = 1 | 2

// The only Markdown shortcuts (#169): "## " Subtítulo, "- " Lista, "1. " Lista numerada, **negrita**, *cursiva*.
const shortcuts = [
  { ...HEADING, regExp: /^(##)\s/ },
  { ...UNORDERED_LIST, regExp: /^(\s*)-\s/ },
  ORDERED_LIST,
  BOLD_STAR,
  ITALIC_STAR,
]

/**
 * One rule for paste (Word, Google Docs) and for shortcuts (#169): any heading becomes a Subtítulo (h2), bold and
 * italic stay, every other format, colour, alignment and indent goes, and links that are not http(s) become plain
 * text (the save refuses them, #173).
 * shortcut: desktop Word's lists (mso-list paragraphs) paste as plain paragraphs; add @lexical/clipboard's HTML import
 * (outside the agreed packages, #169) if writers paste from Word often.
 */
export function registerOnlyWhatTheSiteShows(editor: LexicalEditor) {
  const plainBlock = (node: ParagraphNode | HeadingNode) => {
    if (node.getFormatType()) node.setFormat('')
    if (node.getIndent()) node.setIndent(0)
  }
  return mergeRegister(
    editor.registerNodeTransform(TextNode, (node) => {
      const format = node.getFormat()
      if (format & ~boldAndItalic) node.setFormat(format & boldAndItalic)
      if (node.getStyle()) node.setStyle('')
    }),
    editor.registerNodeTransform(HeadingNode, (node) => {
      if (node.getTag() !== 'h2') node.setTag('h2')
      plainBlock(node)
    }),
    editor.registerNodeTransform(ParagraphNode, plainBlock),
    editor.registerNodeTransform(LinkNode, (node) => {
      if (isWebLink(node.getURL())) return
      for (const child of node.getChildren()) node.insertBefore(child)
      node.remove()
    }),
    editor.registerNodeTransform(ListNode, (node) => {
      if (node.getListType() === 'check') node.setListType('bullet')
    }),
    // A list item holds only text and lists. A block put in one (a card inserted or pasted at a list item, a
    // pasted <li><h3>) moves to after the whole list, or the save refuses the text (#178 review).
    editor.registerNodeTransform(ListItemNode, (item) => {
      let after: LexicalNode = item.getTopLevelElementOrThrow()
      for (const child of item.getChildren()) {
        const block = ($isElementNode(child) || $isDecoratorNode(child)) && !child.isInline()
        if (!block || $isListNode(child)) continue
        after.insertAfter(child)
        after = child
      }
    }),
    // Ctrl+U and the like do nothing.
    editor.registerCommand(
      FORMAT_TEXT_COMMAND,
      (format) => format !== 'bold' && format !== 'italic',
      COMMAND_PRIORITY_HIGH,
    ),
    registerMarkdownShortcuts(editor, shortcuts),
  )
}

/**
 * Rich text with headings only. Not Lexical's RichTextExtension: it also registers Lexical's own quote node, whose
 * type "quote" is our Cita card's (#169).
 */
export const OnlyWhatTheSiteShows = defineExtension({
  name: '@botica/only-what-the-site-shows',
  nodes: () => [HeadingNode],
  register: (editor) =>
    mergeRegister(registerRichText(editor), registerOnlyWhatTheSiteShows(editor)),
})
