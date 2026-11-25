'use client'
import { FieldLabel } from '@payloadcms/ui'
import type { FieldLabelClientProps, StaticLabel } from 'payload'
import { useEffect, useId, useRef, useState } from 'react'

type Part = 'kicker' | 'title' | 'summary' | 'image' | 'caption'
type Spot = { text: string; card: Part[]; post: Part[] }

// Where each post field shows on the site (#70). The drawings are schematic until #72 builds the real frame.
const spots = {
  title: {
    text: 'Es el título grande de la nota y el de su tarjeta en la portada.',
    card: ['title'],
    post: ['title'],
  },
  summary: {
    text: 'Sale debajo del título, dentro de la nota y en su tarjeta de la portada.',
    card: ['summary'],
    post: ['summary'],
  },
  cover: {
    text: 'Es la foto de arriba de la nota y la de su tarjeta. También se ve al compartir el link.',
    card: ['image'],
    post: ['image'],
  },
  caption: {
    text: 'Sale debajo de la foto, solo dentro de la nota.',
    card: [],
    post: ['caption'],
  },
  categories: {
    text: 'La primera sale arriba del título. La nota aparece en la página de cada categoría.',
    card: ['kicker'],
    post: ['kicker'],
  },
} satisfies Record<string, Spot>

export type SpotName = keyof typeof spots

const on = (parts: Part[], part: Part) =>
  `fi-part fi-${part}${parts.includes(part) ? ' is-on' : ''}`

/** Payload's label with a "¿Dónde sale?" button that shows where the field appears on the site. */
export function InfoLabel({ spot, ...props }: FieldLabelClientProps & { spot: SpotName }) {
  const { text, card, post } = spots[spot] as Spot
  const field = props.field as { label?: unknown; required?: boolean } | undefined
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)
      )
        setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <span className="fi" ref={box}>
      <FieldLabel
        label={props.label ?? (field?.label as StaticLabel | undefined)}
        required={props.required ?? field?.required}
        path={props.path}
      />
      <button
        type="button"
        className="fi-button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">i</span>¿Dónde sale?
      </button>
      {open && (
        <span className="fi-pop" id={id} role="dialog" aria-label="Dónde sale en el sitio">
          <span className="fi-text">{text}</span>
          <span className="fi-panes">
            <span className="fi-pane">
              <span className="fi-name">En la portada</span>
              <span className="fi-page">
                <span className="fi-bar">
                  <b>BOTICA</b>
                </span>
                <span className="fi-card">
                  <span className={on(card, 'image')} />
                  <span className={on(card, 'kicker')} />
                  <span className={on(card, 'title')} />
                  <span className={on(card, 'summary')} />
                </span>
                <span className="fi-card fi-card--ghost" />
              </span>
            </span>
            <span className="fi-pane">
              <span className="fi-name">En la nota</span>
              <span className="fi-page">
                <span className="fi-bar">
                  <b>BOTICA</b>
                </span>
                <span className="fi-post">
                  <span className={on(post, 'kicker')} />
                  <span className={on(post, 'title')} />
                  <span className={on(post, 'summary')} />
                  <span className={on(post, 'image')} />
                  <span className={on(post, 'caption')} />
                  <span className="fi-part fi-body" />
                  <span className="fi-part fi-body" />
                </span>
              </span>
            </span>
          </span>
        </span>
      )}
    </span>
  )
}
