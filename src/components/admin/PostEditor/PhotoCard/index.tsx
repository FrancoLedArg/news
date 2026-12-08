'use client'

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import {
  $create,
  $getNodeByKey,
  DecoratorNode,
  type NodeKey,
  nodeSchema,
  numberValue,
  stringValue,
  withField,
} from 'lexical'
import { type ReactNode, use, useState } from 'react'
import { createPortal } from 'react-dom'

import { PhotoWindow, photoShapes } from '@/components/admin/PhotoWindow'

import { CardsContext, cardDOM, useCardField, useTyped } from '../Card'

const schema = nodeSchema<PhotoCardNode>()({
  imageId: withField(numberValue(0, { integer: true }), { field: '__imageId' }),
  caption: withField(stringValue(), { field: '__caption' }),
  credit: withField(stringValue(), { field: '__credit' }),
})

/** Foto (#170 2B): saved as `{ type: 'photo', imageId, caption, credit }` (#169); Epígrafe and Crédito are optional. */
export class PhotoCardNode extends DecoratorNode<ReactNode> {
  __imageId = 0
  __caption = ''
  __credit = ''

  $config() {
    return this.config('photo', { extends: DecoratorNode, json: schema })
  }
  createDOM() {
    return cardDOM()
  }
  updateDOM() {
    return false
  }
  isInline() {
    return false
  }
  decorate() {
    return (
      <PhotoCard
        nodeKey={this.__key}
        imageId={this.__imageId}
        caption={this.__caption}
        credit={this.__credit}
      />
    )
  }
}

export function $createPhotoCardNode(imageId: number) {
  const node = $create(PhotoCardNode)
  node.__imageId = imageId
  return node
}

const floating =
  'inline-flex min-h-9 cursor-pointer items-center rounded-ui border border-line bg-canvas px-3 text-[14px] font-medium text-fg shadow-[0_2px_8px_rgba(0,0,0,.25)] hover:bg-chip'
const quiet =
  'h-[34px] min-w-0 border-0 border-b border-line bg-transparent px-1.5 text-[14px] text-muted placeholder:text-ghost focus:border-fg focus:text-fg focus:outline-none'

/** The photo as the site shows it, Cambiar and Quitar on it, and Epígrafe and Crédito under it as quiet fields. */
function PhotoCard({
  nodeKey,
  imageId,
  caption,
  credit,
}: {
  nodeKey: NodeKey
  imageId: number
  caption: string
  credit: string
}) {
  const [editor] = useLexicalComposerContext()
  const { photos, onPhoto } = use(CardsContext)
  const set = useCardField(nodeKey)
  const [open, setOpen] = useState(false)
  const [captionBox] = useTyped(caption, (value) => set('__caption', value))
  const [creditBox] = useTyped(credit, (value) => set('__credit', value))
  const photo = photos.get(imageId)
  // Uploads are 16:9 when cropped (#168); anything else is shown whole on the quiet grey.
  const cropped = photo && Math.abs(photo.width / photo.height - 16 / 9) < 0.01

  return (
    <figure role="group" aria-label="Foto" className="my-5 grid gap-1.5 font-sans">
      <div className="relative aspect-video overflow-hidden rounded-[4px] bg-chip">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- one file per image, no optimizer (#168)
          <img
            src={photo.url}
            alt={photo.alt}
            className={`size-full ${cropped ? 'object-cover' : 'object-contain'}`}
          />
        ) : (
          <p className="grid size-full place-items-center text-[13px] text-muted">
            No se encontró la foto.
          </p>
        )}
        <div className="absolute top-2.5 right-2.5 flex gap-2">
          <button type="button" className={floating} onClick={() => setOpen(true)}>
            Cambiar
          </button>
          <button
            type="button"
            className={floating}
            onClick={() => editor.update(() => $getNodeByKey(nodeKey)?.remove())}
          >
            Quitar
          </button>
        </div>
      </div>
      <figcaption className="flex flex-wrap gap-x-3 gap-y-1.5">
        <input
          aria-label="Epígrafe"
          className={`${quiet} flex-1 basis-[240px]`}
          placeholder="Epígrafe (opcional)"
          maxLength={300}
          {...captionBox}
        />
        <input
          aria-label="Crédito de la foto"
          className={`${quiet} w-full text-[13px] sm:w-[200px] sm:text-right`}
          placeholder="Foto: crédito (opcional)"
          maxLength={200}
          {...creditBox}
        />
      </figcaption>
      {/* Outside the text's editable area, so its fields and keys stay its own. */}
      {createPortal(
        <PhotoWindow
          open={open}
          shape={photoShapes.text}
          onClose={() => setOpen(false)}
          onSave={(image) => {
            onPhoto(image)
            set('__imageId', image.id)
            setOpen(false)
          }}
        />,
        document.body,
      )}
    </figure>
  )
}
