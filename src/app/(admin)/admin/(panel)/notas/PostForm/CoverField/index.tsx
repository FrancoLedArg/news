'use client'

import { Image01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useState } from 'react'

import { PhotoWindow, photoShapes } from '@/components/admin/PhotoWindow'

export type Cover = { id: number; url: string; alt: string; width: number; height: number }

const floating =
  'inline-flex min-h-9 cursor-pointer items-center rounded-ui border border-line bg-canvas px-3 text-[14px] font-medium text-fg shadow-[0_2px_8px_rgba(0,0,0,.25)] hover:bg-chip'
const quiet =
  'h-[34px] min-w-0 border-0 border-b border-line bg-transparent text-[14px] text-muted placeholder:text-ghost focus:border-fg focus:text-fg focus:outline-none'

/**
 * Foto de portada (#170, 3A → 3B/3C): a dashed 16:9 area that opens the photo window; with a photo, the photo as the
 * site shows it (a cropped one fills the frame, a whole one sits on grey), Cambiar and Quitar on it, and Epígrafe
 * and Crédito de la foto under it as quiet fields.
 */
export function CoverField({
  id,
  cover,
  caption,
  credit,
  invalid,
  onCover,
  onCaption,
  onCredit,
}: {
  id: string
  cover: Cover | null
  caption: string
  credit: string
  invalid: boolean
  onCover: (cover: Cover | null) => void
  onCaption: (value: string) => void
  onCredit: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  // Uploads are 16:9 when cropped (#168); anything else is shown whole.
  const cropped = cover && Math.abs(cover.width / cover.height - 16 / 9) < 0.01

  return (
    <>
      {cover ? (
        <div className="grid gap-1.5">
          <div className="relative aspect-video overflow-hidden rounded-[4px] bg-chip">
            {/* eslint-disable-next-line @next/next/no-img-element -- one file per image, no optimizer (#168) */}
            <img
              src={cover.url}
              alt={cover.alt}
              className={`size-full ${cropped ? 'object-cover' : 'object-contain'}`}
            />
            <div className="absolute top-2.5 right-2.5 flex gap-2">
              <button id={id} type="button" className={floating} onClick={() => setOpen(true)}>
                Cambiar
              </button>
              <button type="button" className={floating} onClick={() => onCover(null)}>
                Quitar
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
            <label className="sr-only" htmlFor="post-caption">
              Epígrafe
            </label>
            <input
              id="post-caption"
              className={`${quiet} flex-1 basis-[240px]`}
              placeholder="Epígrafe (opcional)"
              maxLength={300}
              value={caption}
              onChange={(e) => onCaption(e.target.value)}
            />
            <label className="sr-only" htmlFor="post-credit">
              Crédito de la foto
            </label>
            <input
              id="post-credit"
              className={`${quiet} w-full text-[13px] sm:w-[220px] sm:text-right`}
              placeholder="Foto: crédito (opcional)"
              maxLength={200}
              value={credit}
              onChange={(e) => onCredit(e.target.value)}
            />
          </div>
        </div>
      ) : (
        <button
          id={id}
          type="button"
          data-invalid={invalid || undefined}
          onClick={() => setOpen(true)}
          className="grid aspect-video w-full cursor-pointer place-content-center justify-items-center gap-2.5 rounded-[6px] border-2 border-dashed border-muted bg-nav px-4 text-center hover:bg-chip data-invalid:border-hot-line"
        >
          <HugeiconsIcon icon={Image01Icon} size={30} className="text-muted" />
          <span className="text-[16px] font-semibold">Agregar foto de portada</span>
          <span className="text-[13px] text-muted">
            {/* The board's "Arrastre una imagen" is left out: dropping works in the window, not here. */}
            Haga clic para elegir · JPG, PNG o WebP · hasta 15 MB
          </span>
        </button>
      )}
      <PhotoWindow
        open={open}
        shape={photoShapes.cover}
        onClose={() => setOpen(false)}
        onSave={(image) => {
          onCover({
            id: image.id,
            url: image.url,
            alt: image.alt,
            width: image.width,
            height: image.height,
          })
          setOpen(false)
        }}
      />
    </>
  )
}
