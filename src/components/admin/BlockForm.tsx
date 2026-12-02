'use client'

import {
  Button,
  ConfirmationModal,
  toast,
  useConfig,
  useDocumentDrawerContext,
  useDocumentInfo,
  useDocumentTitle,
  useField,
  useFormFields,
  useModal,
} from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { UploadedImage } from '@/components/UploadedImage'
import { adsMapPath } from '@/lib/adsMap'
import { adState, argentinaDay, oneDay } from '@/lib/blockStatus'
import type { Block, Image } from '@/payload-types'

import tones from './tones.module.css'
import styles from './BlockForm.module.css'

// The block form's own pieces (#111, layout C). They read the form's values, so they follow what staff type.

const dayIndex = (iso: string) => Date.parse(argentinaDay(new Date(iso))) / oneDay
/** Days from the first to the last, both counted. */
const runDays = (start: string, end: string) => dayIndex(end) - dayIndex(start) + 1
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const useValue = <T,>(path: string) => useFormFields(([fields]) => fields[path]?.value as T)

function useApi() {
  const { config } = useConfig()
  return (path: string, init?: RequestInit) =>
    fetch(`${config.serverURL}${config.routes.api}${path}`, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      ...init,
    }).catch(() => undefined)
}

/** The state box on top: the state strip, how far the run is, and "Desactivar / Activar", which saves at once. */
export function BlockState() {
  const { id } = useDocumentInfo()
  const { value: active, setValue } = useField<boolean>({ path: 'active' })
  const startDate = useValue<string | undefined>('startDate')
  const endDate = useValue<string | undefined>('endDate')
  const api = useApi()
  const [busy, setBusy] = useState(false)
  if (!id) return null

  const state = adState({ active, startDate, endDate }, new Date())
  let run: string | undefined
  let done = 0
  if (startDate && endDate && runDays(startDate, endDate) > 0) {
    const total = runDays(startDate, endDate)
    const today = Date.parse(argentinaDay(new Date())) / oneDay
    const day = today - dayIndex(startDate) + 1
    done = Math.min(1, Math.max(0, day / total))
    run =
      state.group === 'ended'
        ? `Duró ${plural(total, 'día')}`
        : day > 0
          ? `Día ${day} de ${total}`
          : `Empieza en ${plural(1 - day, 'día')}`
  }

  async function toggle() {
    setBusy(true)
    const res = await api(`/blocks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !active }),
    })
    setBusy(false)
    if (!res?.ok) {
      toast.error('No se pudo guardar el cambio. Pruebe de nuevo.')
      return
    }
    // Already saved, so the form has nothing new to save.
    setValue(!active, true)
    toast.success(active ? 'Desactivada: ya no se ve en el sitio' : 'Activada: vuelve al sitio')
  }

  return (
    <div className={styles.stateBox} role="group" aria-label="Estado">
      <div className={styles.stateLine}>
        <span className={`${styles.pill} ${tones[state.tone]}`}>{state.label}</span>
        {run && <span className={styles.muted}>{run}</span>}
        <Button
          buttonStyle="secondary"
          size="small"
          margin={false}
          disabled={busy}
          onClick={toggle}
        >
          {active ? 'Desactivar' : 'Activar'}
        </Button>
      </div>
      {run && (
        <div className={styles.bar}>
          <i className={tones[state.tone]} style={{ width: `${done * 100}%` }} />
        </div>
      )}
    </div>
  )
}

type SiteProps = { location: Block['location']; above?: string | null; below?: string | null }

/**
 * The block drawn in its place on the site, between the blocks above and below it. In the side column, + / − on
 * Alto make it taller right there, with a warning when the image no longer fits; saving still works.
 */
export function BlockSite({ location, above, below }: SiteProps) {
  const imageValue = useValue<number | Image | null | undefined>('image')
  const { value: slots = 1, setValue: setSlots } = useField<number>({ path: 'slots' })
  const image = useImage(imageValue)
  const side = location === 'side'
  // Side images are made for one slot per width of height (300 × 300, 300 × 600...).
  const imageSlots =
    image?.width && image.height ? Math.round(image.height / image.width) : undefined

  const ghost = (name?: string | null) =>
    name && (
      <div className={styles.ghost} aria-hidden>
        {name}
      </div>
    )
  return (
    <div className={`${styles.site} ${side ? '' : styles.siteBanner}`}>
      <div className={styles.column}>
        {ghost(above)}
        <div
          className={styles.drawn}
          style={
            side ? { height: `calc(var(--slot) * ${slots} + 12px * ${slots - 1})` } : undefined
          }
        >
          {image ? (
            <UploadedImage image={image} size={side ? 'side' : 'large'} className={styles.image} />
          ) : (
            <span className={styles.muted}>Sin imagen</span>
          )}
        </div>
        {ghost(below)}
      </div>
      {side && (
        <div className={styles.alto}>
          <span className={styles.label} id="alto-label">
            Alto
          </span>
          <div className={styles.stepper} role="group" aria-labelledby="alto-label">
            <button
              type="button"
              aria-label="Menos alto"
              disabled={slots <= 1}
              onClick={() => setSlots(slots - 1)}
            >
              −
            </button>
            <b aria-live="polite">{slots}</b>
            <button type="button" aria-label="Más alto" onClick={() => setSlots(slots + 1)}>
              +
            </button>
            <span className={styles.muted}>
              {slots === 1 ? 'espacio' : 'espacios'} de la columna
            </span>
          </div>
          {imageSlots !== undefined && imageSlots !== slots && (
            <p role="status" className={styles.warning}>
              La imagen es para {plural(imageSlots, 'espacio')}: con este alto se ve con bordes.
              Puede guardar igual.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** The chosen image, read from the API: the form only holds its id. */
function useImage(value: number | Image | null | undefined) {
  const api = useApi()
  const id = typeof value === 'object' ? value?.id : value
  const [image, setImage] = useState<Image>()
  useEffect(() => {
    if (!id) return
    let current = true
    api(`/images/${id}?depth=0`)
      .then((res) => (res?.ok ? res.json() : undefined))
      .then((doc) => current && setImage(doc))
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- api is rebuilt each render; only the id matters
  }, [id])
  return image?.id === id ? image : undefined
}

/** "Dura N días", under Desde and Hasta. */
export function BlockDuration() {
  const startDate = useValue<string | undefined>('startDate')
  const endDate = useValue<string | undefined>('endDate')
  const days = startDate && endDate ? runDays(startDate, endDate) : 0
  if (days < 1) return null
  return <p className={`${styles.muted} ${styles.duration}`}>Dura {plural(days, 'día')}</p>
}

/** "Eliminar", alone at the end of the form: asks first, then sends the block to the Papelera. */
export function BlockRemove() {
  const { id } = useDocumentInfo()
  const { title } = useDocumentTitle()
  const { onDelete } = useDocumentDrawerContext()
  const { openModal } = useModal()
  const { config } = useConfig()
  const router = useRouter()
  const api = useApi()
  if (!id) return null
  const modal = `block-remove-${id}`

  async function remove() {
    const res = await api(`/blocks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ deletedAt: new Date().toISOString() }),
    })
    if (!res?.ok) {
      toast.error('No se pudo eliminar. Pruebe de nuevo.')
      return
    }
    toast.success(`«${title}» pasó a la Papelera`)
    // In the map's panel the map closes it; on its own page, back to the map.
    if (onDelete) await onDelete({ id: String(id) })
    else router.push(`${config.routes.admin}${adsMapPath}`)
  }

  return (
    <div className={styles.removeRow}>
      <Button buttonStyle="error" size="small" margin={false} onClick={() => openModal(modal)}>
        Eliminar
      </Button>
      <ConfirmationModal
        modalSlug={modal}
        heading={`¿Eliminar «${title}»?`}
        body="Pasa a la Papelera. Desde ahí se puede recuperar."
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        onConfirm={remove}
      />
    </div>
  )
}
