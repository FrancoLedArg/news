'use client'

import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { Button, ConfirmationModal, toast, useConfig, useModal } from '@payloadcms/ui'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { asImage, UploadedImage } from '@/components/UploadedImage'
import { argentinaDay, blockStatus, fitsIn, onSite } from '@/lib/blockStatus'
import type { Block } from '@/payload-types'

import '../sideColumn.css'
import styles from './AdsMap.module.css'

type Location = Block['location']
type Lists = Record<Location, Block[]>
type Props = Lists & { version: string; menu: string[] }

const names: Record<Location, string> = { banner: 'Banner', side: 'Columna lateral' }
const deleteModal = 'ads-map-delete'
const leaveQuestion = 'Tiene cambios sin guardar en el mapa. ¿Salir sin guardarlos?'

export function AdsMap({ version, menu, banner, side }: Props) {
  const [saved, setSaved] = useState<Lists>({ banner, side })
  const [lists, setLists] = useState(saved)
  const [deleted, setDeleted] = useState<Block[]>([])
  const [toDelete, setToDelete] = useState<Block>()
  const [day, setDay] = useState(() => argentinaDay(new Date()))
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const { openModal } = useModal()
  const { config } = useConfig()
  const router = useRouter()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const ids = (l: Lists) => JSON.stringify([l.banner.map((b) => b.id), l.side.map((b) => b.id)])
  const changed = deleted.length > 0 || ids(lists) !== ids(saved)
  useLeaveWarning(changed)

  // Noon in Argentina on the chosen day.
  const moment = new Date(`${day}T12:00:00-03:00`)
  const bannerOnSite = lists.banner.filter((b) => blockStatus(b, moment) === onSite).length

  const locationOf = (id: UniqueIdentifier) =>
    id === 'banner' || id === 'side'
      ? id
      : (['banner', 'side'] as const).find((l) => lists[l].some((b) => b.id === id))

  // Crossing into the other location happens while dragging, so the block shows where it will land.
  function onDragOver({ active, over }: DragOverEvent) {
    const from = locationOf(active.id)
    const to = over && locationOf(over.id)
    if (!from || !to || from === to) return
    const block = lists[from].find((b) => b.id === active.id)!
    if (!fitsIn(block.type, to)) return
    const at = lists[to].findIndex((b) => b.id === over.id)
    const target = lists[to].filter((b) => b.id !== block.id)
    target.splice(at < 0 ? target.length : at, 0, block)
    setLists({ ...lists, [from]: lists[from].filter((b) => b.id !== block.id), [to]: target })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const location = over && locationOf(over.id)
    if (!location || location !== locationOf(active.id)) return
    const list = lists[location]
    const from = list.findIndex((b) => b.id === active.id)
    const to = list.findIndex((b) => b.id === over.id)
    if (to >= 0 && from !== to) setLists({ ...lists, [location]: arrayMove(list, from, to) })
  }

  function discard() {
    setLists(saved)
    setDeleted([])
    setError(undefined)
  }

  async function save() {
    setSaving(true)
    setError(undefined)
    const res = await fetch(`${config.serverURL}${config.routes.api}/blocks/map`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        version,
        banner: lists.banner.map((b) => b.id),
        side: lists.side.map((b) => b.id),
        deleted: deleted.map((b) => b.id),
      }),
    }).catch(() => undefined)
    setSaving(false)
    if (!res?.ok) {
      const body = await res?.json().catch(() => undefined)
      setError(
        body?.errors?.[0]?.message ?? 'No se pudieron guardar los cambios. Intente de nuevo.',
      )
      return
    }
    // Saved: no more unsaved changes, while the refresh brings the new version.
    setSaved(lists)
    setDeleted([])
    toast.success('Cambios guardados')
    router.refresh()
  }

  function remove(block: Block) {
    setToDelete(block)
    openModal(deleteModal)
  }

  const zone = (location: Location) => (
    <Zone
      location={location}
      blocks={lists[location]}
      moment={moment}
      onRemove={remove}
      createHref={`${config.routes.admin}/collections/blocks/create?location=${location}`}
    />
  )

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <label>
          Ver el sitio el día{' '}
          <input
            type="date"
            value={day}
            required
            onChange={(e) => e.target.value && setDay(e.target.value)}
          />
        </label>
        <Button
          buttonStyle="secondary"
          margin={false}
          disabled={!changed || saving}
          onClick={discard}
        >
          Descartar
        </Button>
        <Button margin={false} disabled={!changed || saving} onClick={save}>
          Guardar cambios
        </Button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {bannerOnSite > 1 && (
        <p role="status" className={styles.warning}>
          Hay {bannerOnSite} bloques del banner en el sitio ese día: los lectores los ven uno debajo
          del otro.
        </p>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
      >
        <div className={styles.site}>
          <nav className={styles.menu} aria-label="Menú del sitio">
            {menu.length
              ? menu.map((name) => <span key={name}>{name}</span>)
              : [1, 2, 3, 4].map((i) => <span key={i} className={styles.placeholder} />)}
          </nav>
          {zone('banner')}
          <div className={styles.columns}>
            <div className={styles.news} aria-hidden>
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className={styles.placeholder} />
              ))}
            </div>
            {zone('side')}
          </div>
        </div>
      </DndContext>
      <ConfirmationModal
        modalSlug={deleteModal}
        heading="Borrar bloque"
        body={`¿Borrar "${toDelete?.title}"? Se borra al guardar los cambios. La imagen queda en la biblioteca.`}
        confirmLabel="Borrar"
        cancelLabel="Cancelar"
        onConfirm={() => {
          if (!toDelete) return
          const keep = (list: Block[]) => list.filter((b) => b.id !== toDelete.id)
          setLists({ banner: keep(lists.banner), side: keep(lists.side) })
          setDeleted([...deleted, toDelete])
        }}
      />
    </div>
  )
}

type ZoneProps = {
  location: Location
  blocks: Block[]
  moment: Date
  onRemove: (block: Block) => void
  createHref: string
}

function Zone({ location, blocks, moment, onRemove, createHref }: ZoneProps) {
  const { setNodeRef } = useDroppable({ id: location })
  return (
    <section aria-label={names[location]} className={styles[location]}>
      <span className={styles.zoneName} aria-hidden>
        {names[location]}
      </span>
      <SortableContext items={blocks.map((b) => b.id)}>
        <ul ref={setNodeRef} className={styles.list}>
          {blocks.map((block) => (
            <MapBlock
              key={block.id}
              block={block}
              location={location}
              moment={moment}
              onRemove={onRemove}
            />
          ))}
        </ul>
      </SortableContext>
      <Link
        href={createHref}
        className={styles.add}
        aria-label={`Agregar un bloque en ${names[location]}`}
      >
        +
      </Link>
    </section>
  )
}

// A block shows the way the location it sits in draws it, even before a move is saved.
function MapBlock({
  block,
  location,
  moment,
  onRemove,
}: {
  block: Block
  location: Location
  moment: Date
  onRemove: (b: Block) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
  })
  const status = blockStatus(block, moment)
  const image = asImage(block.image)
  return (
    <li
      ref={setNodeRef}
      className={`${styles.block} ${status === onSite ? '' : styles.off}`}
      style={{
        aspectRatio: location === 'side' ? `1 / ${block.slots ?? 1}` : undefined,
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition,
        zIndex: isDragging ? 1 : undefined,
      }}
    >
      <div
        className={styles.handle}
        {...attributes}
        {...listeners}
        aria-label={`Mover ${block.title}`}
      >
        {block.type === 'widget' ? (
          <span className={styles.widget}>
            <small>Widget</small>
            {block.title}
          </span>
        ) : (
          image && (
            <UploadedImage
              image={image}
              size={location === 'side' ? 'side' : 'large'}
              draggable={false}
              className={styles.image}
            />
          )
        )}
      </div>
      <div className={styles.caption}>
        <span>{block.title}</span>
        {status !== onSite && <strong>{status}</strong>}
        <button
          type="button"
          className={styles.remove}
          aria-label={`Borrar ${block.title}`}
          onClick={() => onRemove(block)}
        >
          ×
        </button>
      </div>
    </li>
  )
}

/** Warns before leaving the page, or following a link, with unsaved changes. */
function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    // Admin links are client-side navigations that never fire beforeunload.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest('a[href]')
      if (link && link.getAttribute('target') !== '_blank' && !window.confirm(leaveQuestion)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [active])
}
