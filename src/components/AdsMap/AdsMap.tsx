'use client'

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { Button, Drawer, toast, useConfig, useDocumentDrawer, useModal } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'

import tones from '@/components/admin/tones.module.css'
import { adGroups, adState, timeZone, type AdState } from '@/lib/blockStatus'
import type { Block } from '@/payload-types'

import styles from './AdsMap.module.css'

type Location = Block['location']
type Lists = Record<Location, Block[]>
type Group = AdState['group']

const places: Record<Location, string> = { banner: 'Banner', side: 'Columna lateral' }
const types: Record<Block['type'], string> = {
  ad: 'Publicidad',
  promo: 'Promoción propia',
  widget: 'Widget',
}
const kinds: Record<Block['type'], string> = {
  ad: 'De un anunciante, con fechas pagadas',
  promo: 'Del propio diario, con o sin fechas',
  widget: 'Clima o Dólar',
}
const counters = [
  ['onSite', 'ok'],
  ['endingSoon', 'warn'],
  ['startingSoon', 'info'],
  ['inactive', 'off'],
] as const
const pickDrawer = 'ads-map-pick'

const fullDate = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone,
}).format
const date = (iso: string) => fullDate(new Date(iso))
const slotsText = (n: number) => `${n} espacio${n === 1 ? '' : 's'}`

type Editing = { id?: number; location: Location; type?: Block['type'] }

/** Opens a block's form, or a new block's, in Payload's panel from the right; the page refreshes when it closes. */
function useBlockPanel() {
  const router = useRouter()
  const [editing, setEditing] = useState<Editing>()
  const [DocumentDrawer, , { openDrawer, isDrawerOpen }] = useDocumentDrawer({
    collectionSlug: 'blocks',
    id: editing?.id,
  })
  const opened = useRef(false)
  useEffect(() => {
    if (!editing) return
    if (isDrawerOpen) opened.current = true
    else if (opened.current) {
      opened.current = false
      setEditing(undefined)
      router.refresh()
    } else openDrawer()
  }, [editing, isDrawerOpen, openDrawer, router])

  const panel = editing && (
    <DocumentDrawer
      initialData={editing.id ? undefined : { location: editing.location, type: editing.type }}
      redirectAfterCreate={false}
      onSave={() => router.refresh()}
      onDuplicate={() => router.refresh()}
    />
  )
  return { edit: setEditing, panel }
}

type Props = Lists & { endedCount: number; endedHref: string }

/**
 * The ads map (#111): counters on top, then a plain outline of the site with each block as a text card in its
 * place. A drop saves at once; blocks change order only inside their place.
 */
export function AdsMap({ banner, side, endedCount, endedHref }: Props) {
  const [lists, setLists] = useState<Lists>({ banner, side })
  // A refresh after a save brings the server's copy.
  const [shown, setShown] = useState<Lists>({ banner, side })
  if (shown.banner !== banner || shown.side !== side) {
    setShown({ banner, side })
    setLists({ banner, side })
  }
  const [lit, setLit] = useState<Group>()
  const [picking, setPicking] = useState<Location>('side')
  const { edit, panel } = useBlockPanel()
  const { openModal, closeModal } = useModal()
  const { config } = useConfig()
  const router = useRouter()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const now = new Date()
  const stateOf = (b: Block) => adState(b, now)

  const placeOf = (id: UniqueIdentifier) =>
    (['banner', 'side'] as const).find((l) => lists[l].some((b) => b.id === id))!
  // Blocks never change place (their images have other sizes), so a drag only meets blocks of its own place:
  // under the pointer, or the nearest one when moved with the keyboard.
  const ownPlace: CollisionDetection = (args) => {
    const own = {
      ...args,
      droppableContainers: args.droppableContainers.filter(
        (c) => placeOf(c.id) === placeOf(args.active.id),
      ),
    }
    return args.pointerCoordinates ? pointerWithin(own) : closestCenter(own)
  }

  async function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const location = placeOf(active.id)
    const list = lists[location]
    const to = list.findIndex((b) => b.id === over.id)
    if (to < 0) return
    const moved = arrayMove(
      list,
      list.findIndex((b) => b.id === active.id),
      to,
    )
    const before = lists
    setLists({ ...lists, [location]: moved })
    const at = moved.findIndex((b) => b.id === active.id)
    const res = await fetch(`${config.serverURL}${config.routes.api}/blocks/move`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: active.id,
        after: moved[at - 1]?.id ?? null,
        before: moved[at + 1]?.id ?? null,
      }),
    }).catch(() => undefined)
    if (res?.ok) {
      toast.success('Orden guardado')
      router.refresh()
      return
    }
    setLists(before)
    const body = await res?.json().catch(() => undefined)
    toast.error(body?.errors?.[0]?.message ?? 'No se pudo guardar el orden. Pruebe de nuevo.')
  }

  function add(location: Location) {
    setPicking(location)
    openModal(pickDrawer)
  }

  const zone = (location: Location) => (
    <section aria-label={places[location]} className={styles[location]}>
      <Button
        buttonStyle="primary"
        margin={false}
        className={styles.add}
        onClick={() => add(location)}
      >
        {location === 'banner' ? '+ Agregar al banner' : '+ Agregar'}
      </Button>
      <SortableContext items={lists[location].map((b) => b.id)}>
        <ul className={styles.list}>
          {lists[location].map((block) => (
            <Card
              key={block.id}
              block={block}
              state={stateOf(block)}
              faded={!!lit && stateOf(block).group !== lit}
              onEdit={() => edit({ id: block.id, location })}
            />
          ))}
        </ul>
      </SortableContext>
    </section>
  )

  const counted = [...lists.banner, ...lists.side].filter((b) => b.type !== 'widget')
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>Publicidad</h1>
        <Button el="link" url={endedHref} buttonStyle="secondary" size="small" margin={false}>
          Terminadas ({endedCount})
        </Button>
      </header>
      <div className={styles.counters}>
        {counters.map(([group, tone]) => {
          const blocks = counted.filter((b) => stateOf(b).group === group)
          return (
            <button
              key={group}
              type="button"
              aria-pressed={lit === group}
              className={styles.counter}
              onClick={() => setLit(lit === group ? undefined : group)}
            >
              <b>{blocks.length}</b>
              <span>
                <i className={`${styles.dot} ${tones[tone]}`} />
                {adGroups[group]}
              </span>
              <small>{blocks.map((b) => b.title).join(', ') || 'Ninguna'}</small>
            </button>
          )
        })}
      </div>
      <DndContext
        id="ads-map"
        sensors={sensors}
        collisionDetection={ownPlace}
        onDragEnd={onDragEnd}
      >
        <div className={styles.site}>
          <div className={styles.wireframe} style={{ height: 40 }}>
            Encabezado y menú
          </div>
          {zone('banner')}
          <div className={styles.body}>
            <div className={`${styles.wireframe} ${styles.news}`}>Notas</div>
            {zone('side')}
          </div>
          <div className={styles.wireframe} style={{ height: 48 }}>
            Pie
          </div>
        </div>
      </DndContext>
      <Drawer slug={pickDrawer} title={`Nuevo bloque · ${places[picking]}`} className={styles.pick}>
        <p className={styles.muted}>
          ¿Qué desea agregar en {picking === 'side' ? 'la columna lateral' : 'el banner'}?
        </p>
        <div className={styles.kinds}>
          {(picking === 'side'
            ? (['ad', 'promo', 'widget'] as const)
            : (['ad', 'promo'] as const)
          ).map((type) => (
            <button
              key={type}
              type="button"
              className={styles.kind}
              onClick={() => {
                closeModal(pickDrawer)
                edit({ location: picking, type })
              }}
            >
              <b>{types[type]}</b>
              <span className={styles.muted}>{kinds[type]}</span>
            </button>
          ))}
        </div>
      </Drawer>
      {panel}
    </div>
  )
}

type CardProps = { block: Block; state: AdState; faded: boolean; onEdit: () => void }

/** A block on the map: its state strip, name and type, its dates and height, "⋮⋮ Arrastrar" and "Editar". */
function Card({ block, state, faded, onEdit }: CardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id })
  const slots = block.slots ?? 1
  const side = block.location === 'side'
  const info: [string, ReactNode][] = []
  if (block.type !== 'widget') {
    if (block.startDate) info.push(['Desde', date(block.startDate)])
    if (block.endDate) info.push(['Hasta', date(block.endDate)])
    if (!info.length) info.push(['Fechas', 'Sin fechas: se ve siempre'])
  }
  if (side) info.push(['Alto', slotsText(slots)])
  const stop = (e: MouseEvent) => e.stopPropagation()

  return (
    <li
      ref={setNodeRef}
      className={[
        styles.card,
        side ? '' : styles.wide,
        block.type === 'widget' ? styles.widget : '',
        state.group === 'inactive' ? styles.dim : '',
        faded ? styles.faded : '',
      ].join(' ')}
      style={{
        height: side ? `calc(var(--slot) * ${slots} + 12px * ${slots - 1})` : undefined,
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition,
        zIndex: isDragging ? 1 : undefined,
      }}
      onClick={onEdit}
    >
      <div className={`${styles.band} ${tones[state.tone]}`}>{state.label}</div>
      <div className={styles.who}>
        <b>{block.title}</b>
        <span className={styles.muted}>{types[block.type]}</span>
      </div>
      <dl className={styles.info}>
        {info.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.foot}>
        <span
          ref={setActivatorNodeRef}
          className={styles.drag}
          {...attributes}
          {...listeners}
          aria-label={`Mover ${block.title}`}
          onClick={stop}
        >
          ⋮⋮ Arrastrar
        </span>
        <Button
          buttonStyle="secondary"
          size="small"
          margin={false}
          aria-label={`Editar ${block.title}`}
          onClick={(e) => {
            stop(e)
            onEdit()
          }}
        >
          Editar
        </Button>
      </div>
    </li>
  )
}

type EndedProps = { blocks: Block[]; backHref: string }

/** "Terminadas": ended ads as a record, newest end first, each still editable (renewing = new dates). */
export function EndedAds({ blocks, backHref }: EndedProps) {
  const { edit, panel } = useBlockPanel()
  return (
    <div className={styles.page}>
      <Button
        el="link"
        url={backHref}
        buttonStyle="secondary"
        margin={false}
        className={styles.back}
      >
        ← Volver a Publicidad
      </Button>
      <header className={styles.head}>
        <h1>Terminadas</h1>
      </header>
      <p className={styles.muted}>
        Publicidades que ya no se ven en el sitio. Se guardan como registro.
      </p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Tipo</th>
            <th>Lugar</th>
            <th>Desde</th>
            <th>Hasta</th>
            <th aria-label="Acciones" />
          </tr>
        </thead>
        <tbody>
          {blocks.map((b) => (
            <tr key={b.id}>
              <td>
                <b>{b.title}</b>
              </td>
              <td>{types[b.type]}</td>
              <td>{places[b.location]}</td>
              <td>{b.startDate ? date(b.startDate) : '—'}</td>
              <td>{date(b.endDate!)}</td>
              <td>
                <Button
                  buttonStyle="secondary"
                  size="small"
                  margin={false}
                  aria-label={`Editar ${b.title}`}
                  onClick={() => edit({ id: b.id, location: b.location })}
                >
                  Editar
                </Button>
              </td>
            </tr>
          ))}
          {!blocks.length && (
            <tr>
              <td colSpan={6} className={styles.muted}>
                Ninguna publicidad terminó todavía.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {panel}
    </div>
  )
}
