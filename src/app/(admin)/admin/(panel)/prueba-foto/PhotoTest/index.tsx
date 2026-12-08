'use client'

import { useState } from 'react'

import {
  type PhotoShape,
  PhotoWindow,
  photoShapes,
  type SavedImage,
} from '@/components/admin/PhotoWindow'

const shapes: [string, PhotoShape][] = [
  ['Portada', photoShapes.cover],
  ['Foto en el texto', photoShapes.text],
  ['Banner 970×250', photoShapes.banner],
  ['Celular 320×100', photoShapes.phone],
  ['Columna · 1 espacio', photoShapes.side(1)],
  ['Columna · 2 espacios', photoShapes.side(2)],
]

/** One button per shape; the last saved image is shown below, as the site would get it. */
export function PhotoTest() {
  const [shape, setShape] = useState<PhotoShape | null>(null)
  const [saved, setSaved] = useState<SavedImage | null>(null)

  return (
    <div className="flex flex-col gap-6 p-7">
      <div className="flex flex-wrap gap-2">
        {shapes.map(([label, s]) => (
          <button key={label} type="button" className="btn-ghost" onClick={() => setShape(s)}>
            {label}
          </button>
        ))}
      </div>
      {saved && (
        <figure className="flex max-w-xl flex-col gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- a test page */}
          <img src={saved.url} alt={saved.alt} className="rounded-ui border border-line" />
          <figcaption className="text-muted">
            Guardada: {saved.width} × {saved.height} px
          </figcaption>
        </figure>
      )}
      <PhotoWindow
        open={Boolean(shape)}
        shape={shape ?? photoShapes.cover}
        onClose={() => setShape(null)}
        onSave={(image) => {
          setSaved(image)
          setShape(null)
        }}
      />
    </div>
  )
}
