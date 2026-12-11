'use client'

import { Image01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useId, useState } from 'react'
import { useController, useFormContext } from 'react-hook-form'

import { useField } from '@/components/admin/Field'
import { PhotoWindow, photoShapes } from '@/components/admin/PhotoWindow'

export type Cover = { id: number; url: string; alt: string; width: number; height: number }

const floating =
  'inline-flex min-h-9 cursor-pointer items-center rounded-ui border border-line bg-canvas px-3 text-[14px] font-medium text-fg shadow-[0_2px_8px_rgba(0,0,0,.25)] hover:bg-chip'
const quiet =
  'h-[34px] min-w-0 border-0 border-b border-line bg-transparent text-[14px] text-muted placeholder:text-ghost focus:border-fg focus:text-fg focus:outline-none'

/**
 * Foto de portada (#170, 3A → 3B/3C): a dashed 16:9 area that opens the photo window; with a photo, the photo as the
 * site shows it (a cropped one fills the frame, a whole one sits on grey), Cambiar and Quitar on it, and Epígrafe
 * and Crédito de la foto under it as quiet fields. Its `Field`'s control: the photo's id; `cover` is the photo to
 * show, and `onCover` hears of a new one.
 */
export function CoverField({
  cover,
  onCover,
}: {
  cover: Cover | null
  onCover: (cover: Cover | null) => void
}) {
  // A button takes no aria-invalid: the empty frame shows it with data-invalid.
  const { name, 'aria-invalid': invalid, ...control } = useField()
  const {
    field: { onChange, ref },
  } = useController({ name })
  const { register } = useFormContext()
  const pick = (picked: Cover | null) => {
    onCover(picked)
    onChange(picked?.id ?? null)
  }
  const [open, setOpen] = useState(false)
  const captionId = useId()
  const creditId = useId()
  // Uploads are 16:9 when cropped (#168); anything else is shown whole.
  const cropped = cover && Math.abs(cover.width / cover.height - 16 / 9) < 0.01

  return (
    <>
      {cover ? (
        <div className="grid gap-1.5">
          <div className="relative aspect-video overflow-hidden rounded-[4px] bg-chip">
            <img
              src={cover.url}
              alt={cover.alt}
              className={`size-full ${cropped ? 'object-cover' : 'object-contain'}`}
            />
            <div className="absolute top-2.5 right-2.5 flex gap-2">
              <button
                {...control}
                ref={ref}
                type="button"
                className={floating}
                onClick={() => setOpen(true)}
              >
                Cambiar
              </button>
              <button type="button" className={floating} onClick={() => pick(null)}>
                Quitar
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
            <label className="sr-only" htmlFor={captionId}>
              Epígrafe
            </label>
            <input
              id={captionId}
              className={`${quiet} flex-1 basis-[240px]`}
              placeholder="Epígrafe (opcional)"
              maxLength={300}
              {...register('coverCaption')}
            />
            <label className="sr-only" htmlFor={creditId}>
              Crédito de la foto
            </label>
            <input
              id={creditId}
              className={`${quiet} w-full text-[13px] sm:w-[220px] sm:text-right`}
              placeholder="Foto: crédito (opcional)"
              maxLength={200}
              {...register('photoCredit')}
            />
          </div>
        </div>
      ) : (
        <button
          {...control}
          ref={ref}
          type="button"
          data-invalid={invalid}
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
          pick({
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
