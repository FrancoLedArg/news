'use client'

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { useLexicalNodeSelection } from '@lexical/react/useLexicalNodeSelection'
import { $getNodeByKey, type NodeKey } from 'lexical'
import { createContext, type ReactNode, use, useId, useState } from 'react'

/** A photo the text can show: the upload's id, address, description and size (#169). */
export type EditorPhoto = { id: number; url: string; alt: string; width: number; height: number }

/** What the cards need from the form: the photos already loaded, and whether Publicar was tried. */
export const CardsContext = createContext<{
  photos: Map<number, EditorPhoto>
  onPhoto: (photo: EditorPhoto) => void
  tried: boolean
}>({ photos: new Map(), onPhoto: () => {}, tried: false })

/** The DOM element Lexical puts each card's React part in. */
export const cardDOM = () => document.createElement('div')

/** Writes one field of a card into the text, as one change the form saves (and Deshacer undoes). */
export function useCardField(nodeKey: NodeKey) {
  const [editor] = useLexicalComposerContext()
  return (field: `__${string}`, value: unknown) =>
    editor.update(() => {
      const node = $getNodeByKey(nodeKey)
      if (node) (node.getWritable() as unknown as Record<string, unknown>)[field] = value
    })
}

/**
 * A card in the text (#169, Round 4 board): a quiet box with its name in a pill, and its fields under it. A click
 * on the name selects the whole card, so it can be cut (Ctrl+X) and pasted somewhere else.
 */
export function CardFrame({
  nodeKey,
  name,
  extra,
  children,
}: {
  nodeKey: NodeKey
  name: string
  extra?: ReactNode
  children: ReactNode
}) {
  const [selected, setSelected, clearSelection] = useLexicalNodeSelection(nodeKey)
  return (
    <div
      role="group"
      aria-label={name}
      data-selected={selected || undefined}
      className="my-4 rounded-ui border border-field-line bg-nav font-sans text-[13.5px] leading-normal data-selected:border-fg data-selected:ring-3 data-selected:ring-chip"
    >
      <div
        className="flex cursor-default items-center gap-2 border-b border-line px-2.5 py-[7px] text-[12.5px]"
        onClick={() => {
          clearSelection()
          setSelected(true)
        }}
      >
        <span className="rounded-[4px] border border-line bg-chip px-[7px] py-px font-semibold">
          {name}
        </span>
        {extra}
      </div>
      <div className="grid gap-1.5 p-2.5">{children}</div>
    </div>
  )
}

/**
 * A card's text box props. While the writer types in it, it keeps its own text (the text's update comes a moment
 * later and would move the cursor); otherwise it shows what the text holds, after Deshacer too. `left`: the writer
 * has left it once.
 */
export function useTyped(value: string, onChange: (value: string) => void) {
  const [typing, setTyping] = useState<string | null>(null)
  const [left, setLeft] = useState(false)
  const props = {
    value: typing ?? value,
    onFocus: () => setTyping(value),
    onBlur: () => {
      setTyping(null)
      setLeft(true)
    },
    onChange: (e: { target: { value: string } }) => {
      setTyping(e.target.value)
      onChange(e.target.value)
    },
  }
  return [props, left] as const
}

/** One field of a card. The red line (`error`) shows only after leaving the field, or once Publicar was tried. */
export function CardField({
  label,
  value,
  onChange,
  required,
  error,
  multiline,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  error?: string | false
  multiline?: boolean
  placeholder?: string
}) {
  const id = useId()
  const { tried } = use(CardsContext)
  const [typed, left] = useTyped(value, onChange)
  const shownError = (left || tried) && error
  const props = {
    id,
    ...typed,
    placeholder,
    'aria-invalid': shownError ? true : undefined,
    'aria-describedby': shownError ? `${id}-error` : undefined,
    className:
      'w-full rounded-[6px] border border-field-line bg-canvas px-2.5 py-2 text-[13.5px] text-fg placeholder:text-muted focus:border-fg focus:outline-none aria-invalid:border-hot-line',
  }
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-[11.5px] font-semibold text-muted">
        {label}
        {required && (
          <i aria-hidden="true" className="ms-0.5 text-hot-line not-italic">
            *
          </i>
        )}
      </label>
      {multiline ? (
        <textarea rows={2} {...props} className={`${props.className} resize-y`} />
      ) : (
        <input {...props} />
      )}
      {shownError && (
        <p id={`${id}-error`} className="text-[12px] text-hot-fg">
          {shownError}
        </p>
      )}
    </div>
  )
}
