'use client'
import { FieldLabel } from '@payloadcms/ui'
import type { FieldLabelClientProps, StaticLabel } from 'payload'
import { useEffect, useId, useRef, useState } from 'react'

import { SitePreview } from './SitePreview'
import type { PlaceName } from './SitePlaces'

type Spot = { text: string; places: PlaceName[] }

// Where each post field shows on the site (#70), drawn with the post as typed (#79).
const spots = {
  title: {
    text: 'Es el título grande de la nota y el de su tarjeta en la portada.',
    places: ['lead', 'top'],
  },
  summary: {
    text: 'Sale debajo del título, dentro de la nota y en su tarjeta de la portada.',
    places: ['lead', 'top'],
  },
  cover: {
    text: 'Es la foto de arriba de la nota y la de su tarjeta. También se ve al compartir el link.',
    places: ['lead', 'top', 'whatsapp'],
  },
  caption: {
    text: 'No se ve en el sitio: los lectores de pantalla lo leen junto a la foto de arriba de la nota.',
    places: ['top'],
  },
  categories: {
    text: 'La primera sale arriba del título. La nota aparece en la página de cada categoría.',
    places: ['lead', 'top'],
  },
} satisfies Record<string, Spot>

export type SpotName = keyof typeof spots

/** Payload's label with a "¿Dónde sale?" button that shows where the field appears on the site. */
export function InfoLabel({ spot, ...props }: FieldLabelClientProps & { spot: SpotName }) {
  const { text, places } = spots[spot] as Spot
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
          <span className="fi-frame">
            <SitePreview places={places} />
          </span>
        </span>
      )}
    </span>
  )
}
