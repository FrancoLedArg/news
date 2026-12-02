'use client'
import { FieldLabel, useFormFields } from '@payloadcms/ui'
import type { FieldLabelClientProps } from 'payload'
import { useId, useState } from 'react'

import { cropPosition } from '@/lib/focalPoint'
import { missingToPublish } from '@/lib/postMissing'
import type { Category, Image } from '@/payload-types'

import { useDoc } from './useDoc'

const jump = (path: string) => {
  const field = document.getElementById(`field-${path}`)
  if (!field) return
  field.scrollIntoView({ block: 'center' })
  const target = field.matches('input, textarea')
    ? field
    : field.querySelector<HTMLElement>('input:not([type=hidden]), textarea')
  target?.focus({ preventScroll: true })
}

/** The "Falta" box on top of the post form: each missing item is a button that jumps to its field (#106). */
export function PostMissing() {
  const values = useFormFields(([fields]) => ({
    categories: fields.categories?.value,
    title: fields.title?.value,
    summary: fields.summary?.value,
    coverImage: fields.coverImage?.value,
  }))
  const missing = missingToPublish(values)
  if (!missing.length) return null
  return (
    <div className="post-missing" role="status">
      <b>Falta:</b>
      {missing.map(({ path, label }) => (
        <button key={path} type="button" className="post-missing__item" onClick={() => jump(path)}>
          {label}
        </button>
      ))}
    </div>
  )
}

type Spot =
  'categories' | 'title' | 'summary' | 'coverImage' | 'coverCaption' | 'photoCredit' | 'credits'
type Part = 'category' | 'title' | 'summary' | 'photo' | 'caption' | 'credits'
type Place = 'Nota' | 'Portada' | 'Al compartir'

// Where each field shows on the site (#91, #92), and which part of the small drawings it fills.
const spots: Record<Spot, { text: string; part: Part; places: Place[] }> = {
  categories: {
    text: 'La primera sale arriba del título, en la nota y en su tarjeta. La nota aparece en la página de cada categoría.',
    part: 'category',
    places: ['Nota', 'Portada'],
  },
  title: {
    text: 'Es el título grande de la nota y el de su tarjeta en la portada y en las categorías.',
    part: 'title',
    places: ['Nota', 'Portada', 'Al compartir'],
  },
  summary: {
    text: 'Sale debajo del título de la nota y en las tarjetas grandes de la portada.',
    part: 'summary',
    places: ['Nota', 'Portada'],
  },
  coverImage: {
    text: 'Es la foto de arriba de la nota y la de su tarjeta, siempre recortada en 16:9. También se ve al compartir el enlace.',
    part: 'photo',
    places: ['Nota', 'Portada', 'Al compartir'],
  },
  coverCaption: {
    text: 'Sale debajo de la foto de arriba de la nota, en la misma línea que el crédito.',
    part: 'caption',
    places: ['Nota'],
  },
  photoCredit: {
    text: 'Sale debajo de la foto de arriba de la nota, en la misma línea que el epígrafe.',
    part: 'caption',
    places: ['Nota'],
  },
  credits: {
    text: 'Sale al final de la nota, debajo del nombre de quien la escribió.',
    part: 'credits',
    places: ['Nota'],
  },
}

const text = (value: unknown, fallback: string) =>
  typeof value === 'string' && value ? value : fallback

/** A photo drawn as its 16:9 cut: the card size Payload cut around the punto focal, or the cut worked out here. */
export function photoStyle(image: Image) {
  if (image.sizes?.card?.url) return { backgroundImage: `url("${image.sizes.card.url}")` }
  if (!image.url || !image.width || !image.height) return undefined
  const { x, y } = cropPosition(image as { width: number; height: number }, {
    x: image.focalX ?? 50,
    y: image.focalY ?? 50,
  })
  return { backgroundImage: `url("${image.url}")`, backgroundPosition: `${x}% ${y}%` }
}

function usePost(open: boolean) {
  const values = useFormFields(([fields]) => ({
    category: (fields.categories?.value as unknown[] | undefined)?.[0],
    title: fields.title?.value,
    summary: fields.summary?.value,
    coverImage: fields.coverImage?.value,
    caption: fields.coverCaption?.value,
    photoCredit: fields.photoCredit?.value,
    credits: fields.credits?.value,
  }))
  const category = useDoc<Category>('categories', open ? values.category : null)
  const image = useDoc<Image>('images', open ? values.coverImage : null)
  return { values, category, image }
}
type Post = ReturnType<typeof usePost>

/** The post as typed, drawn small on one page, with the part the field fills outlined and the rest faded. */
function Sheet({ place, part, post }: { place: Place; part: Part; post: Post }) {
  const { values, category, image } = post
  const at = (p: Part) => `sheet__${p}${p === part ? ' sheet__on' : ''}`
  const photo = <div className={at('photo')} style={image ? photoStyle(image) : undefined} />
  const kicker = <div className={at('category')}>{category?.name ?? 'Categoría'} · Hace 2 h</div>
  const title = <div className={at('title')}>{text(values.title, 'El título de la nota')}</div>
  const summary = <div className={at('summary')}>{text(values.summary, 'Acá sale la bajada.')}</div>

  if (place === 'Portada')
    return (
      <div className="sheet">
        {photo}
        {kicker}
        {title}
        {summary}
      </div>
    )
  if (place === 'Al compartir')
    return (
      <div className="sheet sheet--share">
        {photo}
        {title}
        <div className="sheet__domain">botica.com.ar</div>
      </div>
    )
  return (
    <div className="sheet">
      {kicker}
      {title}
      {summary}
      <div className="sheet__author">Autor · fecha · minutos</div>
      {photo}
      <div className={at('caption')}>
        {text(values.caption, 'Epígrafe.')} {text(values.photoCredit, 'Foto: …')}
      </div>
      <div className="sheet__line" />
      <div className="sheet__line" />
      <div className={at('credits')}>{text(values.credits, 'Créditos de la nota')}</div>
    </div>
  )
}

/** The "i" button next to a label: a window that shows where the field shows on the site (#106). */
function FieldInfo({ spot, label }: { spot: Spot; label: string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const post = usePost(open)
  const { text, part, places } = spots[spot]
  return (
    <>
      <button
        type="button"
        className="field-info"
        popoverTarget={id}
        aria-label={`Dónde sale: ${label}`}
        title="¿Dónde sale?"
      >
        i
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label={`Dónde sale: ${label}`}
        className="field-info__window"
        onToggle={(e) => setOpen(e.newState === 'open')}
      >
        <p>{text}</p>
        <div className="field-info__places">
          {places.map((place) => (
            <figure key={place}>
              <figcaption>{place}</figcaption>
              <Sheet place={place} part={part} post={post} />
            </figure>
          ))}
        </div>
      </div>
    </>
  )
}

/** Payload's own label, plus the "i" button for the fields that show on the site. */
export function PostFieldLabel({ field, path = '', required }: FieldLabelClientProps) {
  const fieldLabel = field && 'label' in field ? field.label : undefined
  const label = typeof fieldLabel === 'string' ? fieldLabel : path
  return (
    <div className="post-label">
      <FieldLabel
        label={label}
        path={path}
        required={required ?? (field && 'required' in field ? field.required : false)}
      />
      {path in spots && <FieldInfo spot={path as Spot} label={label} />}
    </div>
  )
}
