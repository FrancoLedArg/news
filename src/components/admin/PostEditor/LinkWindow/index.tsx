'use client'

import { type FormEvent, useId, useState } from 'react'

import { Dialog } from '@/components/admin/Dialog'
import { isWebLink, webLinkMessage } from '@/utils/links'

/** What the window opens with: the selected text, and the link's address and node when editing one. */
export type LinkForm = { text: string; url: string; editing: boolean }

/**
 * The link window (#169): Texto and Dirección web, Guardar and, on a link, Quitar. Only http:// and https://
 * addresses get in. Empty Texto uses the address.
 */
export function LinkWindow({
  form,
  onClose,
  onSave,
  onRemove,
}: {
  form: LinkForm | null
  onClose: () => void
  onSave: (text: string, url: string) => void
  onRemove: () => void
}) {
  return (
    <Dialog
      open={form !== null}
      onClose={onClose}
      title={form?.editing ? 'Editar enlace' : 'Agregar enlace'}
    >
      {form && <LinkFields form={form} onClose={onClose} onSave={onSave} onRemove={onRemove} />}
    </Dialog>
  )
}

function LinkFields({
  form,
  onClose,
  onSave,
  onRemove,
}: {
  form: LinkForm
  onClose: () => void
  onSave: (text: string, url: string) => void
  onRemove: () => void
}) {
  const id = useId()
  const [text, setText] = useState(form.text)
  const [url, setUrl] = useState(form.url)
  const [refused, setRefused] = useState(false)

  const save = (event: FormEvent) => {
    event.preventDefault()
    const address = url.trim()
    if (!isWebLink(address)) return setRefused(true)
    onSave(text.trim() || address, address)
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-text`} className="text-[13px] font-semibold">
          Texto
        </label>
        <input
          id={`${id}-text`}
          // eslint-disable-next-line no-restricted-syntax -- a small window outside React Hook Form (#188)
          className="field"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-url`} className="text-[13px] font-semibold">
          Dirección web
        </label>
        <input
          id={`${id}-url`}
          // eslint-disable-next-line no-restricted-syntax -- a small window outside React Hook Form (#188)
          className="field aria-invalid:border-hot-line"
          inputMode="url"
          placeholder="https://"
          aria-invalid={refused || undefined}
          aria-describedby={refused ? `${id}-error` : undefined}
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setRefused(false)
          }}
        />
        {refused && (
          <p id={`${id}-error`} className="text-[12.5px] text-hot-fg">
            {webLinkMessage}
          </p>
        )}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {form.editing ? (
          <button type="button" className="btn-ghost me-auto py-1.5" onClick={onRemove}>
            Quitar
          </button>
        ) : (
          <button type="button" className="btn-ghost py-1.5" onClick={onClose}>
            Cancelar
          </button>
        )}
        <button type="submit" className="btn py-1.5">
          Guardar
        </button>
      </div>
    </form>
  )
}
