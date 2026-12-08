'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import {
  Alert02Icon,
  Cancel01Icon,
  Delete02Icon,
  MinusSignIcon,
  MoreHorizontalIcon,
  PlusSignIcon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from 'react'

import {
  duplicateBlockAction,
  restoreBlocksAction,
  saveBlockAction,
  setBlockActiveAction,
  trashBlockAction,
} from '@/actions/blocks'
import { useLeaveGuard } from '@/components/admin/AdminLink'
import { Dialog } from '@/components/admin/Dialog'
import { PhotoWindow, photoShapes } from '@/components/admin/PhotoWindow'
import { useToast } from '@/components/admin/Toasts'
import { blockFormSchema, maxSlots, widgetNames } from '@/utils/blockInput'
import { argentinaDay, runDays } from '@/utils/blockStatus'

import {
  type AdBlock,
  type PanelImage,
  type Place,
  placeNames,
  toneClasses,
  typeNames,
} from '../adBlock'

/** Which block the panel shows: an existing one (`block`) or a new one at the end of `location`. */
export type Editing = {
  block?: AdBlock
  location: Place
  /** Its number in its place on the map ("3º"); none for a new or ended block. */
  position?: number
  /** The blocks drawn above and below it, as on the site (#111 layout C). */
  before?: AdBlock
  after?: AdBlock
}

type Type = AdBlock['type']
type Draft = {
  type?: Type
  name: string
  widget: AdBlock['widget']
  link: string
  startDate: string
  endDate: string
  slots: number
  image: PanelImage | null
  phoneImage: PanelImage | null
}

const failed = 'No se pudo guardar. Intente de nuevo.'
const ease: [number, number, number, number] = [0.2, 0, 0, 1]
const focusable =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
const kinds: Record<Type, string> = {
  ad: 'De un anunciante, con fechas pagadas',
  promo: 'Del propio diario, con o sin fechas',
  widget: 'Clima, Dólar o Más leídas',
}
const newTitles: Record<Type, string> = {
  ad: 'Nueva publicidad',
  promo: 'Nueva promoción',
  widget: 'Nuevo widget',
}
const barTones = {
  ok: 'bg-ok-line',
  warn: 'bg-warn',
  bad: 'bg-hot-line',
  info: 'bg-info-line',
  off: 'bg-ghost',
}

const icon = (i: typeof PlusSignIcon, size = 16) => (
  <HugeiconsIcon icon={i} size={size} strokeWidth={1.8} aria-hidden="true" />
)

/**
 * The ad panel (#111 round 8, #170 app-dialog-5): a drawer from the right over the map, with no change of address.
 * Layout C draws the ad in its place, between the blocks above and below it; + / − on Alto makes it taller right
 * there. Desactivar sits in the state box and saves at once; Guardar saves the fields; closing with unsaved changes
 * asks first.
 */
export function BlockPanel({ editing, onClose }: { editing?: Editing; onClose: () => void }) {
  return (
    <AnimatePresence initial={false}>
      {editing && (
        <Drawer
          key={editing.block?.id ?? `nuevo-${editing.location}`}
          editing={editing}
          onClose={onClose}
        />
      )}
    </AnimatePresence>
  )
}

function Drawer({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { block, location, position, before, after } = editing
  const router = useRouter()
  const toast = useToast()
  const reduce = useReducedMotion()
  const titleId = useId()
  const formId = useId()
  const [pending, startTransition] = useTransition()
  const [first] = useState<Draft>(() => ({
    type: block?.type,
    name: block && block.type !== 'widget' ? block.name : '',
    widget: block?.widget ?? null,
    link: block?.link ?? '',
    startDate: block?.startDate ?? '',
    endDate: block?.endDate ?? '',
    slots: block?.slots ?? 1,
    image: block?.image ?? null,
    phoneImage: block?.phoneImage ?? null,
  }))
  const [draft, setDraft] = useState(first)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [photo, setPhoto] = useState<'main' | 'phone'>()
  const [menu, setMenu] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [guard, setGuard] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const dirty = JSON.stringify(draft) !== JSON.stringify(first)
  useLeaveGuard(dirty)
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }))
  const requestClose = () => (dirty ? setGuard(true) : onClose())
  // While a window opens over the drawer, that window owns Esc and Tab.
  const layered = guard || confirming || photo !== undefined

  // From app-dialog-5: focus inside, Tab stays inside, Esc closes (asking first), focus goes back where it was.
  const closeRef = useRef(requestClose)
  useEffect(() => {
    closeRef.current = requestClose
  })
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    return () => back?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (layered) return
    const panel = panelRef.current
    const items = () => Array.from(panel?.querySelectorAll<HTMLElement>(focusable) ?? [])
    if (!panel?.contains(document.activeElement))
      (items()[0] ?? panel)?.focus({ preventScroll: true })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (menu) setMenu(false)
        else closeRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const all = items()
      const [head, last] = [all[0], all[all.length - 1]]
      if (!head || !last) return
      if (event.shiftKey && document.activeElement === head) {
        event.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        head.focus({ preventScroll: true })
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [layered, menu])

  const run = (
    work: () => Promise<{ serverError?: string; validationErrors?: unknown } | undefined>,
    done: () => void,
  ) =>
    startTransition(async () => {
      const result = await work()
      if (!result || result.serverError || result.validationErrors)
        toast({ message: failed, tone: 'error' })
      else {
        done()
        router.refresh()
      }
    })

  const input = {
    id: block?.id,
    location,
    type: draft.type ?? 'ad',
    name: draft.name,
    widget: draft.widget,
    link: draft.link,
    startDate: draft.startDate,
    endDate: draft.endDate,
    slots: draft.slots,
    imageId: draft.image?.id ?? null,
    phoneImageId: draft.phoneImage?.id ?? null,
  }
  const save = () => {
    const check = blockFormSchema.safeParse(input)
    if (!check.success) {
      setErrors(
        Object.fromEntries(
          check.error.issues.map((issue) => [String(issue.path[0]), issue.message]).reverse(),
        ),
      )
      return
    }
    setErrors({})
    run(
      () => saveBlockAction(input),
      () => {
        toast({ message: 'Cambios guardados' })
        onClose()
      },
    )
  }
  const toggle = () =>
    block &&
    run(
      () => setBlockActiveAction({ id: block.id, active: !block.active }),
      () =>
        toast({
          message: block.active
            ? 'Desactivada: ya no se ve en el sitio'
            : 'Activada: vuelve al sitio',
        }),
    )
  const duplicate = () => {
    setMenu(false)
    if (block)
      run(
        () => duplicateBlockAction({ id: block.id }),
        () => toast({ message: 'Copia creada, inactiva, al final de su lugar' }),
      )
  }
  const remove = () => {
    setConfirming(false)
    if (block)
      run(
        () => trashBlockAction({ id: block.id }),
        () => {
          toast({
            message: `«${block.name}» pasó a la Papelera`,
            action: {
              label: 'Deshacer',
              onClick: () =>
                run(
                  () => restoreBlocksAction({ ids: [block.id], asBefore: true }),
                  () => {},
                ),
            },
          })
          onClose()
        },
      )
  }

  const type = draft.type
  const title = block ? block.name : type ? newTitles[type] : 'Nuevo bloque'
  const where = !block
    ? `${placeNames[location]} · al final`
    : position
      ? `${placeNames[location]} · ${position}º`
      : placeNames[location]
  const shape =
    photo === 'phone'
      ? photoShapes.phone
      : location === 'banner'
        ? photoShapes.banner
        : photoShapes.side(draft.slots)

  const field = (name: keyof typeof input, label: string, control: ReactNode, hint?: ReactNode) => (
    <div className="grid gap-1.5">
      <label htmlFor={`${formId}-${name}`} className="text-[13px] font-semibold">
        {label}
      </label>
      {control}
      {hint}
      {errors[name] && <FieldError id={`${formId}-${name}-error`}>{errors[name]}</FieldError>}
    </div>
  )
  const props = (name: keyof typeof input) => ({
    id: `${formId}-${name}`,
    className: 'field',
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${formId}-${name}-error` : undefined,
  })
  const days =
    draft.startDate && draft.endDate && draft.endDate >= draft.startDate
      ? runDays(draft.startDate, draft.endDate)
      : 0

  return (
    <>
      <motion.div
        aria-hidden="true"
        className="fixed inset-0 z-30 bg-black/25 dark:bg-black/60"
        onClick={() => closeRef.current()}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.12, ease } }}
        transition={{ duration: reduce ? 0 : 0.18, ease }}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed inset-y-0 right-0 z-30 flex w-full max-w-[560px] flex-col overflow-y-auto border-l border-line bg-canvas px-7 pb-10 outline-none max-sm:px-4"
        initial={reduce ? { opacity: 0 } : { opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: reduce ? 0 : 8, transition: { duration: reduce ? 0 : 0.12, ease } }}
        transition={{ duration: reduce ? 0 : 0.18, ease }}
      >
        <header className="sticky top-0 z-10 mb-5 flex items-center gap-2.5 border-b border-line bg-canvas pt-5 pb-3.5">
          <h2 id={titleId} className="min-w-0 flex-1 text-[20px] leading-tight font-semibold">
            <span className="block truncate">{title}</span>
            <small className="block text-[13px] font-normal text-muted">{where}</small>
          </h2>
          {type && (
            <button type="submit" form={formId} className="btn px-3.5 py-2" disabled={pending}>
              Guardar
            </button>
          )}
          {block && (
            <div className="relative">
              <button
                type="button"
                aria-label="Más acciones"
                aria-haspopup="menu"
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
                className="btn-ghost size-[38px] p-0"
              >
                {icon(MoreHorizontalIcon, 18)}
              </button>
              {menu && (
                <div
                  role="menu"
                  className="absolute top-11 right-0 z-20 grid min-w-[210px] rounded-ui border border-line bg-pop p-1 shadow-[0_10px_30px_var(--shadow)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={duplicate}
                    className="cursor-pointer rounded-[4px] px-2.5 py-2 text-left hover:bg-chip"
                  >
                    Duplicar
                  </button>
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            aria-label="Cerrar"
            onClick={requestClose}
            className="grid size-8 cursor-pointer place-items-center rounded-ui text-muted hover:bg-chip hover:text-fg"
          >
            {icon(Cancel01Icon, 20)}
          </button>
        </header>

        {!type ? (
          <div className="grid gap-2.5">
            <p className="mb-1 text-muted">
              ¿Qué desea agregar en {location === 'side' ? 'la columna lateral' : 'el banner'}?
            </p>
            {(location === 'side'
              ? (['ad', 'promo', 'widget'] as const)
              : (['ad', 'promo'] as const)
            ).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => set(t === 'widget' ? { type: t, widget: 'weather' } : { type: t })}
                className="grid cursor-pointer gap-0.5 rounded-[6px] border border-line px-4 py-3.5 text-left hover:border-fg"
              >
                <b className="font-semibold">{typeNames[t]}</b>
                <span className="text-[13px] text-muted">{kinds[t]}</span>
              </button>
            ))}
          </div>
        ) : (
          <form
            id={formId}
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              save()
            }}
            className="grid gap-4"
          >
            {block && <StateBox block={block} onToggle={toggle} pending={pending} />}

            {type === 'widget' ? (
              <>
                {field(
                  'widget',
                  'Widget',
                  <select
                    {...props('widget')}
                    value={draft.widget ?? ''}
                    onChange={(e) => set({ widget: e.target.value as Draft['widget'] })}
                  >
                    {(Object.keys(widgetNames) as (keyof typeof widgetNames)[]).map((w) => (
                      <option key={w} value={w}>
                        {widgetNames[w]}
                      </option>
                    ))}
                  </select>,
                )}
                <p className="text-[13px] text-muted">
                  {draft.widget === 'mostRead'
                    ? 'Este widget siempre ocupa 2 espacios y no tiene fechas.'
                    : 'Este widget siempre ocupa 1 espacio y no tiene fechas.'}
                </p>
              </>
            ) : (
              <>
                <InPlace
                  location={location}
                  image={draft.image}
                  slots={draft.slots}
                  before={before}
                  after={after}
                  where={shape.where}
                  error={errors.imageId}
                  onPick={() => setPhoto('main')}
                  onSlots={(slots) => set({ slots })}
                />
                {field(
                  'type',
                  'Tipo',
                  <select
                    {...props('type')}
                    value={type}
                    onChange={(e) => set({ type: e.target.value as Type })}
                  >
                    <option value="ad">{typeNames.ad}</option>
                    <option value="promo">{typeNames.promo}</option>
                  </select>,
                )}
                {field(
                  'name',
                  type === 'ad' ? 'Anunciante' : 'Nombre (solo lo ve el equipo)',
                  <input
                    {...props('name')}
                    value={draft.name}
                    onChange={(e) => set({ name: e.target.value })}
                  />,
                )}
                {field(
                  'link',
                  'Enlace',
                  <input
                    {...props('link')}
                    type="url"
                    inputMode="url"
                    placeholder="https://"
                    value={draft.link}
                    onChange={(e) => set({ link: e.target.value })}
                  />,
                )}
                <div className="grid gap-1.5">
                  <div className="grid grid-cols-2 gap-3">
                    {field(
                      'startDate',
                      'Desde',
                      <input
                        {...props('startDate')}
                        type="date"
                        value={draft.startDate}
                        onChange={(e) => set({ startDate: e.target.value })}
                      />,
                    )}
                    {field(
                      'endDate',
                      'Hasta',
                      <input
                        {...props('endDate')}
                        type="date"
                        value={draft.endDate}
                        onChange={(e) => set({ endDate: e.target.value })}
                      />,
                    )}
                  </div>
                  {days > 0 && (
                    <p className="text-[13px] text-muted">
                      Dura {days} día{days === 1 ? '' : 's'}
                    </p>
                  )}
                </div>
                {location === 'banner' && (
                  <PhoneImage
                    image={draft.phoneImage}
                    onPick={() => setPhoto('phone')}
                    onRemove={() => set({ phoneImage: null })}
                  />
                )}
              </>
            )}

            {block && (
              <div className="mt-3 flex border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="btn-ghost px-3 py-1.5 text-[13px] text-danger-text hover:bg-danger-soft"
                >
                  {icon(Delete02Icon, 15)}
                  Eliminar
                </button>
              </div>
            )}
          </form>
        )}
      </motion.div>

      {/* Outside the drawer: its slide (a transform) would trap these fixed windows inside it. */}
      <PhotoWindow
        open={photo !== undefined}
        shape={shape}
        onClose={() => setPhoto(undefined)}
        onSave={(image) => {
          const saved = { id: image.id, url: image.url, width: image.width, height: image.height }
          set(photo === 'phone' ? { phoneImage: saved } : { image: saved })
          setPhoto(undefined)
        }}
      />
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`¿Eliminar «${block?.name}»?`}
        description="Pasa a la Papelera. Desde ahí se puede restaurar."
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn border-danger bg-danger text-danger-fg"
              onClick={remove}
            >
              Eliminar
            </button>
          </>
        }
      />
      <Dialog
        open={guard}
        onClose={() => setGuard(false)}
        title="Hay cambios sin guardar. ¿Salir igual?"
        description="Si sale, se pierden los cambios."
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setGuard(false)}>
              Quedarse
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setGuard(false)
                onClose()
              }}
            >
              Salir
            </button>
          </>
        }
      />
    </>
  )
}

function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="text-[13px] font-medium text-hot-fg">
      {children}
    </p>
  )
}

/** The state pill, how far along the run is, and Desactivar / Activar (saves at once, #111). */
function StateBox({
  block,
  onToggle,
  pending,
}: {
  block: AdBlock
  onToggle: () => void
  pending: boolean
}) {
  const { startDate: start, endDate: end, state } = block
  const today = argentinaDay(new Date())
  const total = start && end ? runDays(start, end) : 0
  const done = total && Math.min(total, Math.max(0, runDays(start, today)))
  const progress = !total
    ? null
    : state.group === 'ended'
      ? `Duró ${total} días`
      : done
        ? `Día ${done} de ${total}`
        : `Empieza en ${runDays(today, start) - 1} días`
  return (
    <div className="grid gap-2 rounded-[6px] border border-line p-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className={`inline-flex h-[22px] items-center rounded-full px-[9px] text-[12px] font-medium whitespace-nowrap ${toneClasses[state.tone]}`}
        >
          {state.label}
        </span>
        {progress && <span className="text-[13px] text-muted">{progress}</span>}
        <button
          type="button"
          onClick={onToggle}
          disabled={pending}
          className="btn-ghost ms-auto px-2.5 py-1 text-[13px]"
        >
          {block.active ? 'Desactivar' : 'Activar'}
        </button>
      </div>
      {total > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-chip">
          <i
            className={`block h-full rounded-full ${barTones[state.tone]}`}
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      )}
    </div>
  )
}

/** Layout C (#111): the ad drawn in its place, between the blocks above and below it, with Alto beside it. */
function InPlace({
  location,
  image,
  slots,
  before,
  after,
  where,
  error,
  onPick,
  onSlots,
}: {
  location: Place
  image: PanelImage | null
  slots: number
  before?: AdBlock
  after?: AdBlock
  where: string
  error?: string
  onPick: () => void
  onSlots: (slots: number) => void
}) {
  const side = location === 'side'
  const altoId = useId()
  // An image cropped for another height is shown whole, with blank space around it (#168).
  const misfit = side && image && Math.abs(image.width / image.height - 1 / slots) * slots > 0.03
  const ghost = (block: AdBlock | undefined, height: number) =>
    block && (
      <div
        className="grid place-items-center overflow-hidden rounded-[3px] border border-dashed border-ghost text-[11px] whitespace-nowrap text-ghost"
        style={{ height }}
      >
        {block.name}
      </div>
    )
  const art = (
    <div
      className="grid place-items-center overflow-hidden rounded-[3px] bg-chip"
      style={side ? { height: 150 * slots + 12 * (slots - 1) } : { aspectRatio: '970 / 250' }}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- one file per image, no optimizer (#168)
        <img src={image.url} alt="" className="size-full object-contain" />
      ) : (
        <span className="text-[13px] text-muted">Sin imagen</span>
      )}
    </div>
  )
  const actions = (
    <div className="grid justify-items-start gap-2">
      {side && (
        <div className="grid gap-1.5">
          <span className="text-[13px] font-semibold" id={altoId}>
            Alto
          </span>
          <div className="flex items-center gap-2.5" role="group" aria-labelledby={altoId}>
            <button
              type="button"
              aria-label="Menos alto"
              disabled={slots <= 1}
              onClick={() => onSlots(slots - 1)}
              className="btn-ghost size-8 p-0"
            >
              {icon(MinusSignIcon)}
            </button>
            <b className="min-w-4 text-center text-[16px]" aria-live="polite">
              {slots}
            </b>
            <button
              type="button"
              aria-label="Más alto"
              disabled={slots >= maxSlots}
              onClick={() => onSlots(slots + 1)}
              className="btn-ghost size-8 p-0"
            >
              {icon(PlusSignIcon)}
            </button>
            <span className="text-[13px] text-muted">
              {slots === 1 ? 'espacio' : 'espacios'} de la columna
            </span>
          </div>
        </div>
      )}
      <button type="button" onClick={onPick} className="btn-ghost px-2.5 py-1 text-[13px]">
        {image ? 'Cambiar imagen' : 'Elegir imagen'}
      </button>
      <span className="text-[13px] text-muted">{where}</span>
      {misfit && (
        <p className="flex gap-1.5 text-[13px] text-warn-text">
          {icon(Alert02Icon, 15)}
          La imagen no tiene la forma de este alto: se verá entera, con espacio vacío.
        </p>
      )}
      {error && <FieldError>{error}</FieldError>}
    </div>
  )

  return (
    <div
      className={`flex items-start gap-[18px] rounded-[6px] border border-dashed border-line p-3.5 ${side ? '' : 'flex-col'}`}
    >
      <div className={`grid gap-3 ${side ? 'w-[150px] shrink-0' : 'w-full'}`}>
        {ghost(before, side ? 34 : 22)}
        {art}
        {ghost(after, side ? 34 : 22)}
      </div>
      {actions}
    </div>
  )
}

/** The banner's optional phone image (#168: 320 × 100); without one the site uses the banner's. */
function PhoneImage({
  image,
  onPick,
  onRemove,
}: {
  image: PanelImage | null
  onPick: () => void
  onRemove: () => void
}) {
  return (
    <div className="grid gap-1.5">
      <span className="text-[13px] font-semibold">Imagen para celulares (opcional)</span>
      {image ? (
        <div className="flex flex-wrap items-end gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- one file per image, no optimizer (#168) */}
          <img
            src={image.url}
            alt=""
            className="aspect-[320/100] w-[240px] rounded-[3px] bg-chip object-contain"
          />
          <div className="flex gap-2">
            <button type="button" onClick={onPick} className="btn-ghost px-2.5 py-1 text-[13px]">
              Cambiar
            </button>
            <button type="button" onClick={onRemove} className="btn-ghost px-2.5 py-1 text-[13px]">
              Quitar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onPick}
          className="grid cursor-pointer gap-0.5 rounded-[6px] border border-dashed border-field-line p-3.5 text-center hover:border-fg"
        >
          <span className="font-semibold">Elegir imagen</span>
          <span className="text-[13px] text-muted">
            Medida 320 × 100. Si no hay, se usa la del banner.
          </span>
        </button>
      )}
    </div>
  )
}
