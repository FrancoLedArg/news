'use client'
import { Button, FieldError, FieldLabel, useConfig, useField } from '@payloadcms/ui'
import type { UploadFieldClientProps } from 'payload'
import { useEffect, useRef, useState, type PointerEvent } from 'react'

import { cropPosition, dragFocal } from '@/lib/focalPoint'
import type { Image } from '@/payload-types'

import { PostFieldLabel } from './PostForm'
import { useDoc } from './useDoc'

type Point = { x: number; y: number }
type Photo = { url: string; width: number; height: number; name: string }
// A photo picked but not uploaded yet: the image needs its Descripción first.
type Pending = Photo & { file: File; uploaded?: number }

const types = ['image/jpeg', 'image/png', 'image/webp']
const center = { x: 50, y: 50 }

/**
 * The main photo, right in the form (#109, option C): upload from the computer, see the 16:9 cut the site shows,
 * drag the photo to set the punto focal, and write its Descripción. The image keeps the punto focal and the
 * Descripción (`focalX`, `focalY`, `alt`); the post keeps only which image it is.
 */
export function CoverPhoto({ field, path }: UploadFieldClientProps) {
  const { api } = useConfig().config.routes
  const { value, setValue, showError, errorMessage } = useField<number | null>({ path })
  const image = useDoc<Image>('images', value)
  const [pending, setPending] = useState<Pending | null>(null)
  const [focal, setFocal] = useState<Point>(center)
  const [alt, setAlt] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const altInput = useRef<HTMLInputElement>(null)
  const drag = useRef<{ x: number; y: number; focal: Point; box: DOMRect } | null>(null)
  const focalTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // A newly loaded image brings its own punto focal and Descripción.
  const [shownId, setShownId] = useState<number | null>(null)
  if (image && image.id !== shownId) {
    setShownId(image.id)
    setFocal({ x: image.focalX ?? 50, y: image.focalY ?? 50 })
    setAlt(image.alt)
  }
  // A just uploaded photo shows from the computer until the image loads, so the box never flashes empty.
  if (image && pending?.uploaded === image.id) {
    URL.revokeObjectURL(pending.url)
    setPending(null)
  }

  const photo: Photo | null =
    pending ??
    (image?.url && image.width && image.height
      ? {
          url: image.sizes?.large?.url || image.url,
          width: image.width,
          height: image.height,
          name: image.filename ?? '',
        }
      : null)

  async function send(url: string, init: RequestInit) {
    setSaving(true)
    setError('')
    try {
      const response = await fetch(url, { credentials: 'include', ...init })
      const json = await response.json()
      if (!response.ok) throw new Error(json.errors?.[0]?.message)
      return json.doc as Image
    } catch (e) {
      setError((e as Error).message || 'No se pudo guardar la foto. Pruebe otra vez.')
    } finally {
      setSaving(false)
    }
  }

  async function upload(picked: Pending, altText: string, point: Point) {
    const body = new FormData()
    body.append('file', picked.file)
    body.append('_payload', JSON.stringify({ alt: altText, focalX: point.x, focalY: point.y }))
    const doc = await send(`${api}/images`, { method: 'POST', body })
    if (!doc) return
    setPending({ ...picked, uploaded: doc.id })
    setValue(doc.id)
  }

  // Payload cuts the sizes again when the punto focal comes as uploadEdits, as its own focal point editor sends it.
  function saveFocal(point: Point) {
    if (pending || !image) return
    clearTimeout(focalTimer.current)
    focalTimer.current = setTimeout(async () => {
      const edits = new URLSearchParams({
        'uploadEdits[focalPoint][x]': String(point.x),
        'uploadEdits[focalPoint][y]': String(point.y),
      })
      await send(`${api}/images/${image.id}?${edits}`, json({}))
    }, 400)
  }

  // The Descripción saves itself a moment after typing, like the post's autosave. A picked photo uploads with it.
  useEffect(() => {
    const text = alt.trim()
    if (!text || saving || pending?.uploaded) return
    if (!pending && (!image || text === image.alt)) return
    const timer = setTimeout(() => {
      if (pending) upload(pending, text, focal)
      else if (image) send(`${api}/images/${image.id}`, json({ alt: text }))
    }, 800)
    return () => clearTimeout(timer)
    // Only typing starts a save; the punto focal goes with the upload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alt, pending, image, saving])

  function pick(file: File | undefined) {
    if (!file) return
    if (!types.includes(file.type)) return setError('Suba una foto JPG, PNG o WebP.')
    const url = URL.createObjectURL(file)
    const img = new window.Image()
    img.onload = () => {
      setPending({ file, url, width: img.naturalWidth, height: img.naturalHeight, name: file.name })
      setFocal(center)
      setAlt('')
      setError('')
      altInput.current?.focus()
    }
    img.src = url
  }

  function remove() {
    setPending(null)
    setAlt('')
    setValue(null)
  }

  const move = (e: PointerEvent, d: NonNullable<typeof drag.current>) =>
    dragFocal(photo!, d.box, d.focal, { x: e.clientX - d.x, y: e.clientY - d.y })

  const position = photo && cropPosition(photo, focal)

  return (
    <div className="field-type cover-photo" id={`field-${path}`}>
      <PostFieldLabel field={field} path={path} required />
      <FieldError path={path} message={errorMessage} showError={showError} />
      {photo && position ? (
        <>
          <div className="cover-photo__block">
            <div
              className="cover-photo__crop"
              role="slider"
              tabIndex={0}
              aria-label="Encuadre de la foto: arrastre la foto o use las flechas"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(focal.y)}
              style={{
                backgroundImage: `url("${photo.url}")`,
                backgroundPosition: `${position.x}% ${position.y}%`,
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                const box = e.currentTarget.getBoundingClientRect()
                drag.current = { x: e.clientX, y: e.clientY, focal, box }
              }}
              onPointerMove={(e) => drag.current && setFocal(move(e, drag.current))}
              onPointerUp={(e) => {
                if (!drag.current) return
                const point = move(e, drag.current)
                drag.current = null
                setFocal(point)
                saveFocal(point)
              }}
              onKeyDown={(e) => {
                const step = {
                  ArrowUp: [0, -10],
                  ArrowDown: [0, 10],
                  ArrowLeft: [-10, 0],
                  ArrowRight: [10, 0],
                }[e.key]
                if (!step) return
                e.preventDefault()
                const box = e.currentTarget.getBoundingClientRect()
                const point = dragFocal(photo, box, focal, { x: step[0]!, y: step[1]! })
                setFocal(point)
                saveFocal(point)
              }}
            >
              <span className="cover-photo__tag">16:9</span>
              <span className="cover-photo__hint">Arrastre para encuadrar</span>
            </div>
            <div className="cover-photo__side">
              <p className="cover-photo__name">
                {photo.name}
                <small>
                  {photo.width} × {photo.height} px · recortada en 16:9, como en el sitio
                </small>
              </p>
              <div className="cover-photo__buttons">
                <Button
                  buttonStyle="secondary"
                  size="small"
                  margin={false}
                  onClick={() => fileInput.current?.click()}
                >
                  Subir otra
                </Button>
                <Button buttonStyle="secondary" size="small" margin={false} onClick={remove}>
                  Quitar
                </Button>
              </div>
              <p className="cover-photo__state" role="status">
                {error ||
                  (saving
                    ? 'Guardando la foto…'
                    : pending
                      ? 'Escriba la descripción para guardar la foto.'
                      : '')}
              </p>
            </div>
          </div>
          <div className={`field-type text${alt.trim() ? '' : ' error'}`}>
            <FieldLabel
              label="Descripción (para quien no puede ver la imagen)"
              htmlFor="field-coverAlt"
              required
            />
            <div className="field-type__wrap">
              <input
                id="field-coverAlt"
                ref={altInput}
                type="text"
                value={alt}
                onChange={(e) => setAlt(e.target.value)}
              />
            </div>
          </div>
        </>
      ) : (
        <label
          className="cover-photo__drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            pick(e.dataTransfer.files[0])
          }}
        >
          <span>Arrastre una foto aquí o</span>
          <span className="btn btn--style-secondary btn--size-small">Subir imagen</span>
          {error && <span className="cover-photo__state">{error}</span>}
          <input
            type="file"
            accept={types.join(',')}
            className="cover-photo__file"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </label>
      )}
      {photo && (
        <input
          ref={fileInput}
          type="file"
          tabIndex={-1}
          aria-hidden
          accept={types.join(',')}
          className="cover-photo__file"
          onChange={(e) => {
            pick(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      )}
    </div>
  )
}

const json = (body: object): RequestInit => ({
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})
