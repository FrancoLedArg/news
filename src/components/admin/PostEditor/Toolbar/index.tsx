'use client'

import {
  ArrowDown01Icon,
  LeftToRightListBulletIcon,
  LeftToRightListNumberIcon,
  Link02Icon,
  ParagraphIcon,
  PlusSignIcon,
  Redo03Icon,
  TextBoldIcon,
  TextItalicIcon,
  Tick02Icon,
  Undo03Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { $createLinkNode, $isLinkNode, $toggleLink, type LinkNode } from '@lexical/link'
import {
  $isListNode,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  REMOVE_LIST_COMMAND,
} from '@lexical/list'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { $createHeadingNode, $isHeadingNode } from '@lexical/rich-text'
import {
  $createParagraphNode,
  $createTextNode,
  $findMatchingParent,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $insertNodes,
  $isRangeSelection,
  $setSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  CLICK_COMMAND,
  COMMAND_PRIORITY_NORMAL,
  createCommand,
  FORMAT_TEXT_COMMAND,
  KEY_DOWN_COMMAND,
  type LexicalNode,
  mergeRegister,
  type RangeSelection,
  REDO_COMMAND,
  UNDO_COMMAND,
} from 'lexical'
import { type ReactNode, use, useEffect, useRef, useState } from 'react'

import { PhotoWindow, photoShapes } from '@/components/admin/PhotoWindow'

import { CardsContext } from '../Card'
import { type LinkForm, LinkWindow } from '../LinkWindow'
import { $createPhotoCardNode } from '../PhotoCard'
import { $createQuestionCardNode } from '../QuestionCard'
import { $createQuoteCardNode } from '../QuoteCard'
import { $createVideoCardNode } from '../VideoCard'

type Block = 'paragraph' | 'h2' | 'bullet' | 'number'

/** The Enlace button and Ctrl/Cmd+K: opens the link window. */
const OPEN_LINK_COMMAND = createCommand<void>('OPEN_LINK_COMMAND')

const button =
  'inline-flex h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-[6px] px-2 text-[14px] text-fg hover:bg-chip aria-pressed:bg-chip disabled:cursor-default disabled:text-ghost disabled:hover:bg-transparent'
const separator = <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-line" />
const icon = (svg: IconSvgElement) => (
  <HugeiconsIcon icon={svg} size={18} strokeWidth={1.8} aria-hidden="true" />
)

/** Removes a link and keeps its text. */
function $unwrap(link: LinkNode) {
  for (const child of link.getChildren()) link.insertBefore(child)
  link.remove()
}

/** Puts a card where the cursor is (at the end when the text was never clicked), with a paragraph after it. */
function $insertCard(node: LexicalNode) {
  if ($getSelection()) $insertNodes([node])
  else $getRoot().append(node)
  if (!node.getNextSibling()) node.insertAfter($createParagraphNode())
}

/**
 * The editor's toolbar (#169, the 2B board): Párrafo ▾ · B · I · Enlace · Lista · Lista numerada · + Insertar ▾ ·
 * Deshacer · Rehacer. Every button has a Spanish name. On a phone it is one row of icons that stays at the top
 * (#122 4B). It also opens the link window from Ctrl/Cmd+K and from a click on a link in the text.
 */
export function Toolbar() {
  const [editor] = useLexicalComposerContext()
  const { onPhoto } = use(CardsContext)
  const [block, setBlock] = useState<Block>('paragraph')
  const [bold, setBold] = useState(false)
  const [italic, setItalic] = useState(false)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)
  const [link, setLink] = useState<
    (LinkForm & { key?: string; selection?: RangeSelection }) | null
  >(null)
  const [photoOpen, setPhotoOpen] = useState(false)

  useEffect(() => {
    /** Opens the link window for a link (the clicked one, or the one at the cursor), or for the selected text. */
    const $openLink = (clicked?: LexicalNode | null) => {
      const selection = $getSelection()
      const node = clicked ?? ($isRangeSelection(selection) ? selection.anchor.getNode() : null)
      const current = node && ($isLinkNode(node) ? node : $findMatchingParent(node, $isLinkNode))
      if ($isLinkNode(current))
        return setLink({
          text: current.getTextContent(),
          url: current.getURL(),
          editing: true,
          key: current.getKey(),
        })
      setLink({
        text: $isRangeSelection(selection) ? selection.getTextContent() : '',
        url: '',
        editing: false,
        selection: $isRangeSelection(selection) ? selection.clone() : undefined,
      })
    }

    return mergeRegister(
      editor.registerUpdateListener(({ editorState }) =>
        editorState.read(() => {
          const selection = $getSelection()
          if (!$isRangeSelection(selection)) return
          setBold(selection.hasFormat('bold'))
          setItalic(selection.hasFormat('italic'))
          const anchor = selection.anchor.getNode()
          const list = $findMatchingParent(anchor, $isListNode)
          const top = anchor.getTopLevelElement()
          setBlock(
            list
              ? list.getListType() === 'number'
                ? 'number'
                : 'bullet'
              : $isHeadingNode(top)
                ? 'h2'
                : 'paragraph',
          )
        }),
      ),
      editor.registerCommand(
        CAN_UNDO_COMMAND,
        (can) => (setCanUndo(can), false),
        COMMAND_PRIORITY_NORMAL,
      ),
      editor.registerCommand(
        CAN_REDO_COMMAND,
        (can) => (setCanRedo(can), false),
        COMMAND_PRIORITY_NORMAL,
      ),
      editor.registerCommand(OPEN_LINK_COMMAND, () => ($openLink(), true), COMMAND_PRIORITY_NORMAL),
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (event) => {
          if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return false
          event.preventDefault()
          $openLink()
          return true
        },
        COMMAND_PRIORITY_NORMAL,
      ),
      editor.registerCommand(
        CLICK_COMMAND,
        (event) => {
          const anchor = (event.target as HTMLElement).closest('a')
          const node = anchor && $getNearestNodeFromDOMNode(anchor)
          if ($isLinkNode(node)) $openLink(node)
          return false
        },
        COMMAND_PRIORITY_NORMAL,
      ),
    )
  }, [editor])

  const setBlockType = (type: 'paragraph' | 'h2') =>
    editor.update(() => {
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return
      const tops = new Set(
        [selection.anchor.getNode(), ...selection.getNodes()].map((n) => n.getTopLevelElement()),
      )
      for (const top of tops) {
        if (type === 'h2' && !$isHeadingNode(top) && !$isListNode(top))
          top?.replace($createHeadingNode('h2'), true)
        if (type === 'paragraph' && $isHeadingNode(top)) top.replace($createParagraphNode(), true)
      }
    })

  const toggleList = (type: 'bullet' | 'number') =>
    block === type
      ? editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined)
      : editor.dispatchCommand(
          type === 'bullet' ? INSERT_UNORDERED_LIST_COMMAND : INSERT_ORDERED_LIST_COMMAND,
          undefined,
        )

  const insert = (create: () => LexicalNode) => editor.update(() => $insertCard(create()))

  const saveLink = (text: string, url: string) => {
    const form = link!
    setLink(null)
    editor.update(() => {
      const current = form.key ? $getNodeByKey(form.key) : null
      if ($isLinkNode(current)) {
        current.setURL(url)
        if (text !== current.getTextContent()) current.clear().append($createTextNode(text))
        return
      }
      const selection = form.selection?.clone() ?? $getRoot().selectEnd()
      $setSelection(selection)
      if (!selection.isCollapsed() && text === selection.getTextContent()) $toggleLink(url)
      else selection.insertNodes([$createLinkNode(url).append($createTextNode(text))])
    })
  }

  const removeLink = () => {
    const key = link?.key
    setLink(null)
    editor.update(() => {
      const current = key ? $getNodeByKey(key) : null
      if ($isLinkNode(current)) $unwrap(current)
    })
  }

  return (
    <div
      role="toolbar"
      aria-label="Formato del texto"
      className="flex items-center gap-0.5 border-b border-line bg-canvas px-2 py-1.5 max-sm:sticky max-sm:top-[var(--post-bar,0px)] max-sm:z-10 max-sm:justify-between max-sm:shadow-[0_6px_14px_var(--shadow)]"
    >
      <Menu
        label={
          <>
            <span className="max-sm:sr-only">{block === 'h2' ? 'Subtítulo' : 'Párrafo'}</span>
            <span className="sm:hidden">{icon(ParagraphIcon)}</span>
          </>
        }
        name="Tipo de texto"
        items={[
          {
            label: 'Párrafo',
            checked: block === 'paragraph',
            onPick: () => setBlockType('paragraph'),
          },
          { label: 'Subtítulo', checked: block === 'h2', onPick: () => setBlockType('h2') },
        ]}
      />
      <span className="max-sm:hidden">{separator}</span>
      <button
        type="button"
        className={button}
        aria-label="Negrita"
        aria-pressed={bold}
        onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'bold')}
      >
        {icon(TextBoldIcon)}
      </button>
      <button
        type="button"
        className={button}
        aria-label="Cursiva"
        aria-pressed={italic}
        onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'italic')}
      >
        {icon(TextItalicIcon)}
      </button>
      <button
        type="button"
        className={button}
        aria-label="Enlace"
        onClick={() => editor.dispatchCommand(OPEN_LINK_COMMAND, undefined)}
      >
        {icon(Link02Icon)}
      </button>
      <button
        type="button"
        className={button}
        aria-label="Lista"
        aria-pressed={block === 'bullet'}
        onClick={() => toggleList('bullet')}
      >
        {icon(LeftToRightListBulletIcon)}
      </button>
      <button
        type="button"
        className={button}
        aria-label="Lista numerada"
        aria-pressed={block === 'number'}
        onClick={() => toggleList('number')}
      >
        {icon(LeftToRightListNumberIcon)}
      </button>
      <span className="max-sm:hidden">{separator}</span>
      <Menu
        label={
          <>
            {icon(PlusSignIcon)}
            <span className="max-sm:sr-only">Insertar</span>
          </>
        }
        items={[
          { label: 'Foto', onPick: () => setPhotoOpen(true) },
          { label: 'Video o red social', onPick: () => insert($createVideoCardNode) },
          { label: 'Cita', onPick: () => insert($createQuoteCardNode) },
          { label: 'Pregunta', onPick: () => insert($createQuestionCardNode) },
        ]}
        className="max-sm:border max-sm:border-line"
        end
      />
      <span className="flex-1 max-sm:hidden" />
      <span className="contents max-sm:hidden">
        <button
          type="button"
          className={button}
          aria-label="Deshacer"
          disabled={!canUndo}
          onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
        >
          {icon(Undo03Icon)}
        </button>
        <button
          type="button"
          className={button}
          aria-label="Rehacer"
          disabled={!canRedo}
          onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
        >
          {icon(Redo03Icon)}
        </button>
      </span>

      <LinkWindow
        form={link}
        onClose={() => setLink(null)}
        onSave={saveLink}
        onRemove={removeLink}
      />
      <PhotoWindow
        open={photoOpen}
        shape={photoShapes.text}
        onClose={() => setPhotoOpen(false)}
        onSave={(image) => {
          onPhoto(image)
          setPhotoOpen(false)
          insert(() => $createPhotoCardNode(image.id))
        }}
      />
    </div>
  )
}

/**
 * A toolbar menu (editor-1's block menu): opens on click or arrow keys, arrows move, Esc closes and returns to its
 * button, a click outside closes it. `name` names the menu when the button shows its current choice.
 */
function Menu({
  label,
  name,
  items,
  className = '',
  end,
}: {
  label: ReactNode
  name?: string
  items: { label: string; checked?: boolean; onPick: () => void }[]
  className?: string
  /** Opens toward the left (the last button on a phone). */
  end?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const radio = items.some((item) => item.checked !== undefined)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])
  useEffect(() => {
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-event-handler -- moves the browser's focus (outside React) to the active item once it has rendered
    if (open) refs.current[active]?.focus({ preventScroll: true })
  }, [open, active])

  const show = () => {
    setActive(
      Math.max(
        0,
        items.findIndex((item) => item.checked),
      ),
    )
    setOpen(true)
  }
  const close = () => {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`${button} ${className}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            show()
          }
        }}
      >
        {label}
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={12}
          strokeWidth={1.8}
          aria-hidden="true"
          className={`text-muted ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={name ?? 'Insertar'}
          className={`absolute top-full z-30 mt-1.5 w-[200px] ${end ? 'right-0' : 'left-0'} rounded-ui border border-line bg-canvas p-1 shadow-[0_12px_24px_-12px_var(--shadow)]`}
          onKeyDown={(e) => {
            const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 }
            if (e.key in moves) {
              e.preventDefault()
              setActive((i) => (i + moves[e.key] + items.length) % items.length)
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              close()
            } else if (e.key === 'Tab') setOpen(false)
          }}
        >
          {items.map((item, i) => (
            <button
              key={item.label}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role={radio ? 'menuitemradio' : 'menuitem'}
              aria-checked={radio ? Boolean(item.checked) : undefined}
              tabIndex={i === active ? 0 : -1}
              onFocus={() => setActive(i)}
              onClick={() => {
                setOpen(false)
                item.onPick()
              }}
              className="flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-[6px] px-2 text-left text-[14px] text-fg hover:bg-chip focus-visible:bg-chip focus-visible:outline-none"
            >
              <span className="flex-1">{item.label}</span>
              {item.checked && icon(Tick02Icon)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
