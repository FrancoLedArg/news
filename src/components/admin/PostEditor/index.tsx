'use client'

import { HistoryExtension } from '@lexical/history'
import { LinkExtension } from '@lexical/link'
import { ListExtension } from '@lexical/list'
import { ContentEditable } from '@lexical/react/LexicalContentEditable'
import { LexicalExtensionComposer } from '@lexical/react/LexicalExtensionComposer'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import {
  configExtension,
  defineExtension,
  HISTORY_MERGE_TAG,
  type SerializedEditorState,
} from 'lexical'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useController } from 'react-hook-form'

import { useField } from '@/components/admin/Field'

import { isWebLink } from '@/utils/links'
import { countWords } from '@/utils/postBody'
import { readingMinutes } from '@/utils/readingMinutes'

import { CardsContext, type EditorPhoto } from './Card'
import { OnlyWhatTheSiteShows } from './onlyWhatTheSiteShows'
import { PhotoCardNode } from './PhotoCard'
import { QuestionCardNode } from './QuestionCard'
import { QuoteCardNode } from './QuoteCard'
import { Toolbar } from './Toolbar'
import { VideoCardNode } from './VideoCard'

export type { EditorPhoto }

// How the text looks while writing: close to the site's post text, in the admin's 15px (#107).
const theme = {
  paragraph: 'mb-3',
  heading: { h2: 'mt-6 mb-2 text-[19px] leading-snug font-bold' },
  list: {
    ul: 'mb-3 list-disc ps-6',
    ol: 'mb-3 list-decimal ps-6',
    listitem: 'my-1',
    nested: { listitem: 'list-none' },
  },
  link: 'text-fg underline underline-offset-2',
  text: { bold: 'font-bold', italic: 'italic' },
}

/**
 * The post's Texto (#169): Lexical inside React Bits Pro's editor-1 frame, with the 2B board's look. The toolbar is
 * on top, the box is about one screen tall and scrolls inside itself, and the footer counts words and minutes. On a
 * phone the box grows with the text and the toolbar stays at the top (#122 4B).
 *
 * It is its `Field`'s control (#188): each change (not a cursor move) hands Lexical's full JSON to the form, whose
 * autosave saves it. The form's value is read once, when it mounts: give it a new `key` to load another text
 * (Descartar). Once the form was submitted (Publicar), every card shows its red line.
 */
export function PostEditor({
  photos,
  onPhoto,
}: {
  photos: EditorPhoto[]
  onPhoto: (photo: EditorPhoto) => void
}) {
  const { name, ...control } = useField()
  const {
    field: { value: body, onChange, ref },
    formState: { isSubmitted: tried },
  } = useController({ name })
  const [extension] = useState(() =>
    defineExtension({
      name: '@botica/post-editor',
      namespace: 'PostEditor',
      dependencies: [
        OnlyWhatTheSiteShows,
        HistoryExtension,
        ListExtension,
        configExtension(LinkExtension, { validateUrl: isWebLink }),
      ],
      nodes: () => [PhotoCardNode, VideoCardNode, QuoteCardNode, QuestionCardNode],
      theme,
      $initialEditorState: body ? JSON.stringify(body) : null,
      onError: (error) => {
        throw error
      },
    }),
  )
  const [latest, setLatest] = useState(body)
  const words = countWords(latest)
  const cards = useMemo(
    () => ({ photos: new Map(photos.map((p) => [p.id, p])), onPhoto, tried }),
    [photos, onPhoto, tried],
  )

  return (
    <CardsContext value={cards}>
      <LexicalExtensionComposer extension={extension} contentEditable={null}>
        {/* The border darkens while the text has focus, like the other text boxes (focus:border-fg). */}
        <div className="rounded-[10px] border border-line bg-canvas has-[[contenteditable]:focus]:border-fg">
          <Toolbar />
          <div className="relative sm:h-[70dvh] sm:overflow-y-auto">
            <ContentEditable
              {...control}
              ref={ref}
              aria-label="Texto"
              aria-placeholder="Escriba el texto de la nota…"
              placeholder={
                <p className="pointer-events-none absolute top-5 left-4 text-[15px] text-muted sm:left-7">
                  Escriba el texto de la nota…
                </p>
              }
              className="min-h-[320px] px-4 py-5 text-[15px] leading-[1.6] text-fg focus:outline-none sm:px-7"
            />
          </div>
          <footer className="border-t border-line px-3.5 py-2 text-[13px] text-muted tabular-nums">
            {words} {words === 1 ? 'palabra' : 'palabras'} · {readingMinutes(latest)} min de lectura
          </footer>
        </div>
        <OnTextChange
          onChange={(json) => {
            setLatest(json)
            onChange(json)
          }}
        />
      </LexicalExtensionComposer>
    </CardsContext>
  )
}

/**
 * Calls `onChange` with the full JSON on each change of the text. Not Lexical's OnChangePlugin: it skips the first
 * change of an empty editor, so a single typed letter in Nueva nota would never be saved. A cursor move, the text
 * loading, and the empty paragraph an empty editor makes on its first click are not changes (#169, #170).
 */
function OnTextChange({ onChange }: { onChange: (body: SerializedEditorState) => void }) {
  const [editor] = useLexicalComposerContext()
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })
  useEffect(
    () =>
      editor.registerUpdateListener(
        ({ editorState, prevEditorState, dirtyElements, dirtyLeaves, tags }) => {
          if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return
          if (tags.has(HISTORY_MERGE_TAG)) return
          const json = editorState.toJSON()
          const [only, ...rest] = json.root.children as { type: string; children?: unknown[] }[]
          const blank = !rest.length && only?.type === 'paragraph' && !only.children?.length
          if (prevEditorState.isEmpty() && blank) return
          latest.current(json)
        },
      ),
    [editor],
  )
  return null
}
