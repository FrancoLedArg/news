'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { PlusSignIcon } from '@hugeicons/core-free-icons'
import { type DragControls, Reorder, useDragControls } from 'motion/react'
import { useRouter } from 'next/navigation'
import { type CSSProperties, useState, useTransition } from 'react'

import { moveBlocksAction } from '@/actions/blocks'
import { useToast } from '@/components/admin/Toasts'
import { type AdState, adGroups } from '@/utils/blockStatus'

import { type AdBlock, dayNumbers, type Place, spaces, toneClasses, typeNames } from '../adBlock'
import { BlockPanel, type Editing } from '../BlockPanel'

type Lists = Record<Place, AdBlock[]>
type Group = Exclude<AdState['group'], 'ended'>

// The counters (#111), with the dot colour of each.
const tiles: [Group, string][] = [
  ['onSite', 'bg-ok-line'],
  ['endingSoon', 'bg-warn'],
  ['startingSoon', 'bg-info-line'],
  ['inactive', 'bg-ghost'],
]

// A side block is as tall as its slots: 200px a slot plus the 12px gaps it covers (#111 board).
const slotHeight = (slots: number) => 200 * slots + 12 * (slots - 1)

const icon = (i: typeof PlusSignIcon) => (
  <HugeiconsIcon icon={i} size={16} strokeWidth={1.8} aria-hidden="true" />
)

/**
 * The ads map (#111 board, screen C): the counters, then a plain outline of the site with each block as a text card
 * in its place. A drop saves at once (no toast, #170); blocks only change order inside their place. A click opens
 * the panel over the map, without changing the address.
 */
export function AdsMap({ banner, side }: Lists) {
  const router = useRouter()
  const toast = useToast()
  const [, startTransition] = useTransition()
  const [lists, setLists] = useState<Lists>({ banner, side })
  // A refresh after a save brings the server's copy.
  const [shown, setShown] = useState<Lists>({ banner, side })
  if (shown.banner !== banner || shown.side !== side) {
    setShown({ banner, side })
    setLists({ banner, side })
  }
  const [lit, setLit] = useState<Group>()
  const [editing, setEditing] = useState<{ id?: number; location: Place }>()
  const [said, setSaid] = useState('')

  const save = (location: Place, list: AdBlock[]) =>
    startTransition(async () => {
      const result = await moveBlocksAction({ location, ids: list.map((b) => b.id) })
      if (!result || result.serverError || result.validationErrors) {
        toast({
          message: result?.serverError ?? 'No se pudo guardar el orden. Intente de nuevo.',
          tone: 'error',
        })
        setLists({ banner, side })
      } else setSaid('Orden guardado')
      router.refresh()
    })

  const reorder = (location: Place) => (order: number[]) =>
    setLists((all) => ({
      ...all,
      [location]: order.map((id) => all[location].find((b) => b.id === id)!),
    }))
  // A drag ends: save only when the order changed.
  const dropped = (location: Place) => {
    const now = lists[location]
    if (now.some((b, i) => b.id !== shown[location][i]?.id)) save(location, now)
  }
  // The keyboard: ↑ / ↓ on a card's "Arrastrar" handle moves it one place and saves.
  const step = (location: Place, id: number, by: -1 | 1) => {
    const list = [...lists[location]]
    const from = list.findIndex((b) => b.id === id)
    const to = from + by
    if (to < 0 || to >= list.length) return
    ;[list[from], list[to]] = [list[to], list[from]]
    setLists({ ...lists, [location]: list })
    save(location, list)
  }

  const counted = [...lists.banner, ...lists.side].filter((b) => b.type !== 'widget')
  const open = (location: Place, block?: AdBlock) => setEditing({ id: block?.id, location })
  // Read from the latest lists, so a save (Desactivar…) shows at once in the open panel.
  const panel = editing && panelFor(lists[editing.location], editing)

  const place = (location: Place) => (
    // shortcut: motion's Reorder sometimes moves a card past only one neighbour when heights differ a lot (the arrows
    // and a second drag fix it); measure the layout on drag start or switch to a pointer-based sort if staff hit it.
    <Reorder.Group
      axis="y"
      values={lists[location].map((b) => b.id)}
      onReorder={reorder(location)}
      aria-label={location === 'banner' ? 'Banner' : 'Columna lateral'}
      className="grid list-none gap-3"
    >
      {lists[location].map((block) => (
        <Card
          key={block.id}
          block={block}
          faded={lit !== undefined && block.state.group !== lit}
          onOpen={() => open(location, block)}
          onDrop={() => dropped(location)}
          onStep={(by) => step(location, block.id, by)}
        />
      ))}
    </Reorder.Group>
  )

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([group, dot]) => {
          const these = counted.filter((b) => b.state.group === group)
          return (
            <button
              key={group}
              type="button"
              aria-pressed={lit === group}
              onClick={() => setLit(lit === group ? undefined : group)}
              className="grid cursor-pointer content-start gap-0.5 rounded-ui border border-line px-3.5 py-3 text-left hover:border-ghost aria-pressed:border-fg aria-pressed:shadow-[inset_0_0_0_1px_var(--fg)]"
            >
              <b className="text-[28px] leading-[1.1] font-semibold tabular-nums">{these.length}</b>
              <span className="flex items-center gap-1.5 text-[13px] font-medium">
                <i className={`size-2 shrink-0 rounded-full ${dot}`} />
                {adGroups[group]}
              </span>
              <small className="truncate text-[12px] text-muted">
                {these.map((b) => b.name).join(', ') || 'Ninguna'}
              </small>
            </button>
          )
        })}
      </div>

      <div className="grid gap-3 rounded-ui border border-line p-4 max-sm:p-3">
        <Wire className="h-10">Encabezado y menú</Wire>
        <button type="button" className="btn w-full" onClick={() => open('banner')}>
          {icon(PlusSignIcon)}
          Agregar al banner
        </button>
        {place('banner')}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
          <Wire className="items-start pt-6 max-sm:hidden">Notas</Wire>
          <div className="grid content-start gap-3">
            <button type="button" className="btn w-full" onClick={() => open('side')}>
              {icon(PlusSignIcon)}
              Agregar
            </button>
            {place('side')}
          </div>
        </div>
        <Wire className="h-12">Pie</Wire>
      </div>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>

      <BlockPanel editing={panel} onClose={() => setEditing(undefined)} />
    </>
  )
}

/** The panel's view of a block on the map: its number and its neighbours. Gone (deleted elsewhere): closed. */
function panelFor(
  list: AdBlock[],
  { id, location }: { id?: number; location: Place },
): Editing | undefined {
  if (id === undefined) return { location, before: list[list.length - 1] }
  const at = list.findIndex((b) => b.id === id)
  if (at < 0) return undefined
  return { block: list[at], location, position: at + 1, before: list[at - 1], after: list[at + 1] }
}

function Wire({ className, children }: { className: string; children: string }) {
  return (
    <div
      className={`grid place-items-center justify-items-center rounded-[4px] border border-dashed border-line text-[13px] text-ghost ${className}`}
    >
      {children}
    </div>
  )
}

/** A block's text card (#111): state strip, name and type, dates and height, then Arrastrar and Editar. */
function Card({
  block,
  faded,
  onOpen,
  onDrop,
  onStep,
}: {
  block: AdBlock
  faded: boolean
  onOpen: () => void
  onDrop: () => void
  onStep: (by: -1 | 1) => void
}) {
  const controls = useDragControls()
  const wide = block.location === 'banner'
  const widget = block.type === 'widget'
  const facts: [string, string][] = []
  if (!widget) {
    if (block.startDate && block.endDate)
      facts.push(['Desde', dayNumbers(block.startDate)], ['Hasta', dayNumbers(block.endDate)])
    else if (block.startDate) facts.push(['Desde', dayNumbers(block.startDate)])
    else if (block.endDate) facts.push(['Hasta', dayNumbers(block.endDate)])
    else facts.push(['Fechas', 'Sin fechas: se ve siempre'])
  }
  if (!wide) facts.push(['Alto', spaces(block.slots)])
  const dim = block.active ? '' : 'opacity-45'
  const style: CSSProperties | undefined = wide ? undefined : { height: slotHeight(block.slots) }

  return (
    <Reorder.Item
      value={block.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      style={style}
      // The whole card opens the panel; Editar is the same for the keyboard.
      onClick={onOpen}
      className={`flex cursor-pointer flex-col gap-2 overflow-hidden rounded-[6px] border bg-canvas px-3 py-2.5 hover:border-ghost ${widget ? 'border-dashed border-ghost bg-nav' : 'border-line'} ${wide ? 'sm:aspect-[8/1] sm:flex-row sm:items-center sm:gap-5 sm:py-0 sm:ps-0 sm:pe-[18px]' : ''} ${faded ? 'opacity-25' : ''}`}
    >
      <div
        className={`-mx-3 -mt-2.5 px-3 py-1.5 text-[13px] font-semibold ${toneClasses[block.state.tone]} ${dim} ${wide ? 'sm:m-0 sm:flex sm:w-[150px] sm:shrink-0 sm:items-center sm:self-stretch sm:px-4' : ''}`}
      >
        {block.state.label}
      </div>
      <div className={`grid leading-[1.3] ${dim} ${wide ? 'sm:min-w-[200px]' : ''}`}>
        <b className="text-[15px] font-semibold">{block.name}</b>
        <span className="text-[13px] text-muted">{typeNames[block.type]}</span>
      </div>
      <dl
        className={`m-0 grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5 text-[13px] leading-[1.35] ${dim} ${wide ? 'sm:flex sm:flex-wrap sm:gap-x-1.5' : ''}`}
      >
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className={`m-0 tabular-nums ${wide ? 'sm:me-3.5' : ''}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className={`mt-auto flex items-center gap-2 ${wide ? 'sm:ms-auto sm:mt-0' : ''}`}>
        <Handle name={block.name} controls={controls} onStep={onStep} />
        <button
          type="button"
          className="btn-ghost ms-auto px-2.5 py-1 text-[13px]"
          onClick={(event) => {
            event.stopPropagation()
            onOpen()
          }}
        >
          Editar
        </button>
      </div>
    </Reorder.Item>
  )
}

/** "⋮⋮ Arrastrar": starts the drag, or moves the card with ↑ / ↓. */
function Handle({
  name,
  controls,
  onStep,
}: {
  name: string
  controls: DragControls
  onStep: (by: -1 | 1) => void
}) {
  return (
    <button
      type="button"
      aria-label={`Mover «${name}»`}
      title="Arrastrar para mover; con el teclado, flechas arriba y abajo"
      onPointerDown={(event) => {
        event.preventDefault()
        controls.start(event)
      }}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        onStep(event.key === 'ArrowUp' ? -1 : 1)
      }}
      className="cursor-grab touch-none rounded-[4px] px-1 py-0.5 text-[12px] text-muted hover:text-fg active:cursor-grabbing"
    >
      <span aria-hidden="true">⋮⋮ </span>Arrastrar
    </button>
  )
}
