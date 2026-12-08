'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { Alert02Icon, MinusSignIcon, PlusSignIcon, Upload04Icon } from '@hugeicons/core-free-icons'
import {
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

import { uploadImage } from '@/actions/images'
import { Dialog } from '@/components/admin/Dialog'

import { cropArea, smallForSpace } from './cropArea'

/** A space an image goes into: its proportions, and how many pixels wide the site shows it (for the warning). */
export type PhotoShape = {
  title: string
  where: string
  width: number
  height: number
  need: number
}

/** Every space of #168, with the photo window's words (1B v3). */
export const photoShapes = {
  cover: {
    title: 'Foto de portada',
    where: 'Arriba de la nota · 16:9',
    width: 16,
    height: 9,
    need: 800,
  },
  text: {
    title: 'Foto en el texto',
    where: 'Dentro del texto · 16:9',
    width: 16,
    height: 9,
    need: 680,
  },
  banner: {
    title: 'Imagen del anuncio',
    where: 'Banner en computadoras · 970 × 250',
    width: 970,
    height: 250,
    need: 970,
  },
  phone: {
    title: 'Imagen para celulares',
    where: 'Banner en celulares · 320 × 100',
    width: 320,
    height: 100,
    need: 320,
  },
  /** The side column: 1 slot is square, more is 1 wide by that many tall. */
  side: (slots: number): PhotoShape => ({
    title: 'Imagen del anuncio',
    where:
      slots === 1
        ? 'Columna lateral · 1 espacio (cuadrada)'
        : `Columna lateral · ${slots} espacios (1 × ${slots})`,
    width: 1,
    height: slots,
    need: 300,
  }),
} satisfies Record<string, PhotoShape | ((slots: number) => PhotoShape)>

/** What the upload saved: store `id` (never the address), show `url`. */
export type SavedImage = {
  id: number
  filename: string
  url: string
  alt: string
  width: number
  height: number
}

// The same limit as maxUploadBytes in src/utils/db/images.ts, checked here first so a big file isn't sent.
const maxBytes = 15 * 1024 * 1024
const types = ['image/jpeg', 'image/png', 'image/webp']
const notAnImage = 'El archivo no es una imagen JPG, PNG o WebP.'

type Picked = { file: File; src: string; width: number; height: number }

/**
 * The photo window (#170, 1B v3/v4), for every space: the cover, photos in the text and each ad shape. Staff pick
 * a file, choose Recortar (the frame stays still and they move and zoom the photo under it; what is cut off sits
 * under a haze) or Sin recortar (the whole image in the space's shape, the blank part checkered), and write the
 * Descripción. Guardar uploads it and calls `onSave` with the saved image; the parent then closes the window.
 *
 *   <PhotoWindow open={open} shape={photoShapes.cover} onClose={() => setOpen(false)} onSave={(image) => …} />
 */
export function PhotoWindow({
  open,
  shape,
  onClose,
  onSave,
}: {
  open: boolean
  shape: PhotoShape
  onClose: () => void
  onSave: (image: SavedImage) => void
}) {
  const [picked, setPicked] = useState<Picked | null>(null)
  const [crop, setCrop] = useState(true)
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 })
  const [zoom, setZoom] = useState(1)
  const [alt, setAlt] = useState('')
  const [altMissing, setAltMissing] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // Each opening starts empty (React's "adjust state when a prop changes" pattern, no effect).
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setPicked(null)
      setAlt('')
      setAltMissing(false)
      setError('')
    }
  }
  // The browser's copy of the picked file is freed when another is picked or the window goes away.
  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.src)), [picked])

  const fileInput = useRef<HTMLInputElement>(null)
  const ids = { alt: useId(), altHelp: useId(), zoom: useId() }

  function pick(file: File | undefined) {
    if (!file) return
    setError('')
    if (!types.includes(file.type)) return setError(notAnImage)
    if (file.size > maxBytes)
      return setError('El archivo pesa más de 15 MB. Elija uno más liviano.')
    const src = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setPicked({ file, src, width: img.naturalWidth, height: img.naturalHeight })
      setCrop(true)
      setCenter({ x: 0.5, y: 0.5 })
      setZoom(1)
    }
    img.onerror = () => {
      URL.revokeObjectURL(src)
      setError(notAnImage)
    }
    img.src = src
  }

  const box = picked && cropArea(picked, shape, center, zoom)

  async function save() {
    if (!picked || !box) return
    if (!alt.trim()) {
      setAltMissing(true)
      document.getElementById(ids.alt)?.focus()
      return
    }
    setSaving(true)
    setError('')
    const form = new FormData()
    form.set('file', picked.file)
    form.set('alt', alt)
    if (crop) form.set('crop', JSON.stringify(box))
    try {
      const result = await uploadImage(form)
      if (result?.data?.image) return onSave(result.data.image)
      setError(result?.data?.error ?? 'No se pudo guardar. Intente de nuevo.')
    } catch {
      setError('No se pudo guardar. Revise su conexión e intente de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  const badge =
    shape.width < 20 ? `${shape.width}:${shape.height}` : `${shape.width} × ${shape.height}`
  const small = picked && box && smallForSpace(shape, crop ? box : picked)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={shape.title}
      description={shape.where}
      wide
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn" onClick={save} disabled={!picked || saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <input
        ref={fileInput}
        type="file"
        accept={types.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          pick(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {!picked ? (
        <DropArea shape={shape} onPick={pick} onChoose={() => fileInput.current?.click()} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div role="group" aria-label="Recorte" className="inline-flex">
              {[
                { label: 'Recortar', on: crop, set: true },
                { label: 'Sin recortar', on: !crop, set: false },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  aria-pressed={b.on}
                  onClick={() => setCrop(b.set)}
                  className={`min-h-9 cursor-pointer border px-3.5 text-[14px] first:rounded-s-ui last:rounded-e-ui last:border-s-0 ${
                    b.on
                      ? 'border-primary bg-primary text-primary-fg'
                      : 'border-line text-fg hover:bg-chip'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <div className="flex min-w-0 items-center gap-2 text-[13px] text-muted">
              <span className="truncate">
                {picked.file.name} · {picked.width} × {picked.height} px
              </span>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="min-h-9 cursor-pointer px-1 whitespace-nowrap text-fg underline"
              >
                Cambiar archivo
              </button>
            </div>
          </div>

          {crop && box ? (
            <CropStage
              picked={picked}
              shape={shape}
              box={box}
              badge={badge}
              onMove={(dx, dy) => {
                // From the box's new corner back to its centre, as a share of the image.
                setCenter({
                  x: (box.left + dx + box.width / 2) / picked.width,
                  y: (box.top + dy + box.height / 2) / picked.height,
                })
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2.5">
              <Stage className="bg-transparent">
                <div
                  className="relative overflow-hidden rounded border border-line bg-white bg-[length:16px_16px] [background-image:conic-gradient(#e4e4e7_25%,transparent_0_50%,#e4e4e7_0_75%,transparent_0)] dark:bg-[#27272a] dark:[background-image:conic-gradient(#3f3f46_25%,transparent_0_50%,#3f3f46_0_75%,transparent_0)]"
                  style={frameSize(shape)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- the browser's own copy of the picked file */}
                  <img
                    src={picked.src}
                    alt=""
                    className="absolute inset-0 size-full object-contain"
                  />
                  <Badge>{badge}</Badge>
                </div>
              </Stage>
              <span className="text-[13px] text-muted">Lo cuadriculado es espacio vacío.</span>
            </div>
          )}

          {crop && (
            <div className="flex items-center justify-center gap-2">
              <ZoomButton
                label="Alejar"
                icon={MinusSignIcon}
                onClick={() => setZoom(Math.max(1, zoom - 0.25))}
              />
              <label htmlFor={ids.zoom} className="sr-only">
                Acercar
              </label>
              <input
                id={ids.zoom}
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(event) => setZoom(Number(event.target.value))}
                className="w-40 accent-[var(--primary)] sm:w-60"
              />
              <ZoomButton
                label="Acercar"
                icon={PlusSignIcon}
                onClick={() => setZoom(Math.min(3, zoom + 0.25))}
              />
            </div>
          )}

          {small && (
            <p className="flex items-start gap-2.5 rounded-ui bg-[#fff4d6] px-3 py-2.5 text-[14px]/[1.4] text-[#6b4500] dark:bg-[#3a2c0c] dark:text-[#f6d68a]">
              <HugeiconsIcon
                icon={Alert02Icon}
                size={18}
                aria-hidden="true"
                className="mt-px shrink-0"
              />
              Esta imagen es chica para este espacio y puede verse borrosa.
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.alt} className="text-[14px] font-semibold">
              Descripción <span className="font-normal text-muted">(obligatoria)</span>
            </label>
            <textarea
              id={ids.alt}
              rows={2}
              value={alt}
              placeholder="Qué se ve en la imagen"
              aria-invalid={altMissing || undefined}
              aria-describedby={ids.altHelp}
              onChange={(event) => {
                setAlt(event.target.value)
                if (event.target.value.trim()) setAltMissing(false)
              }}
              className={`field resize-y ${altMissing ? 'border-hot-fg' : ''}`}
            />
            <span
              id={ids.altHelp}
              className={`text-[13px] ${altMissing ? 'text-hot-fg' : 'text-muted'}`}
            >
              {altMissing ? 'Falta la descripción.' : 'La leen quienes no pueden ver la imagen.'}
            </span>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="rounded-ui bg-hot px-3 py-2.5 text-[14px] text-hot-fg">
          {error}
        </p>
      )}
    </Dialog>
  )
}

/** The frame's size inside a stage: the shape's proportions, as big as fits with 24px around it. */
const frameSize = (shape: PhotoShape): CSSProperties => ({
  aspectRatio: `${shape.width} / ${shape.height}`,
  width: `min(100cqw - 48px, (100cqh - 48px) * ${shape.width / shape.height})`,
})

function Stage({ className = '', ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={`relative flex h-[260px] w-full items-center justify-center overflow-hidden rounded-[10px] [container-type:size] sm:h-[380px] ${className}`}
    />
  )
}

function Badge({ children }: { children: string }) {
  return (
    <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/75 px-2 py-0.5 text-[12px] text-white">
      {children}
    </span>
  )
}

function ZoomButton({
  label,
  icon,
  onClick,
}: {
  label: string
  icon: typeof PlusSignIcon
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-9 cursor-pointer place-items-center rounded-ui border border-line text-fg hover:bg-chip"
    >
      <HugeiconsIcon icon={icon} size={16} aria-hidden="true" />
    </button>
  )
}

/** Recortar: the frame stays still, the photo moves under it (drag, or the arrow keys); outside it is hazed. */
function CropStage({
  picked,
  shape,
  box,
  badge,
  onMove,
}: {
  picked: Picked
  shape: PhotoShape
  box: ReturnType<typeof cropArea>
  badge: string
  /** Moves the box by this many image pixels. */
  onMove: (dx: number, dy: number) => void
}) {
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; box: typeof box } | null>(null)
  // Image pixels per screen pixel in the frame.
  const scale = () => box.width / (frame.current?.getBoundingClientRect().width || box.width)

  const down = (event: PointerEvent) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, box }
  }
  const move = (event: PointerEvent) => {
    const start = drag.current
    if (!start) return
    // Dragging the photo right shows more of its left side: the box goes the other way.
    const k = scale()
    onMove(
      start.box.left - box.left - (event.clientX - start.x) * k,
      start.box.top - box.top - (event.clientY - start.y) * k,
    )
  }
  const keys = (event: KeyboardEvent) => {
    const step = box.width * 0.05
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    }
    const by = arrows[event.key]
    if (!by) return
    event.preventDefault()
    onMove(by[0], by[1])
  }

  return (
    <Stage
      tabIndex={0}
      aria-label="Mover la foto dentro del marco, con las flechas o arrastrando"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={keys}
      className="cursor-grab touch-none bg-[#d4d4d8] active:cursor-grabbing dark:bg-[#3f3f46]"
    >
      <div ref={frame} className="relative" style={frameSize(shape)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the browser's own copy of the picked file */}
        <img
          src={picked.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute max-w-none select-none"
          style={{
            left: `${(-box.left / box.width) * 100}%`,
            top: `${(-box.top / box.height) * 100}%`,
            width: `${(picked.width / box.width) * 100}%`,
            height: `${(picked.height / box.height) * 100}%`,
          }}
        />
        <div className="pointer-events-none absolute inset-0 shadow-[0_0_0_2000px_rgb(255_255_255/0.74)] outline-2 outline-[#18181b] dark:shadow-[0_0_0_2000px_rgb(255_255_255/0.62)]">
          <Badge>{badge}</Badge>
        </div>
      </div>
      <span className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-black/80 px-2.5 py-1 text-[12px] whitespace-nowrap text-white">
        Arrastre para mover · lo claro se corta
      </span>
    </Stage>
  )
}

/** No file yet: a drop area in the space's shape. */
function DropArea({
  shape,
  onPick,
  onChoose,
}: {
  shape: PhotoShape
  onPick: (file: File | undefined) => void
  onChoose: () => void
}) {
  const [over, setOver] = useState(false)
  return (
    <Stage
      className="bg-chip"
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        onPick(event.dataTransfer.files[0])
      }}
    >
      {/* On a phone a banner-shaped area is too low for its words: there it fills the stage. */}
      <div
        className={`flex size-full flex-col items-center justify-center gap-2.5 rounded-md border-2 border-dashed p-3 text-center sm:aspect-(--ratio) sm:h-auto sm:w-(--frame-width) ${
          over ? 'border-fg' : 'border-muted'
        }`}
        style={
          {
            '--ratio': frameSize(shape).aspectRatio,
            '--frame-width': frameSize(shape).width,
          } as CSSProperties
        }
      >
        <HugeiconsIcon icon={Upload04Icon} size={28} aria-hidden="true" className="text-muted" />
        <span className="text-[15px]">Arrastre una imagen aquí</span>
        <button type="button" className="btn py-2" onClick={onChoose}>
          Elegir archivo
        </button>
        <span className="text-[13px] text-muted">JPG, PNG o WebP · hasta 15 MB</span>
      </div>
    </Stage>
  )
}
