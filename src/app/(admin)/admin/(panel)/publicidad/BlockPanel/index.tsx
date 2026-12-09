'use client'

import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { useWatch } from 'react-hook-form'

import { restoreBlocksAction, saveBlockAction, trashBlockAction } from '@/actions/blocks'
import { AdminForm } from '@/components/admin/AdminForm'
import { useConfirmLeave } from '@/components/admin/AdminLink'
import { Dialog } from '@/components/admin/Dialog'
import { Icon } from '@/components/admin/Icon'
import { PhotoWindow, photoShapes } from '@/components/admin/PhotoWindow'
import { useToast } from '@/components/admin/Toasts'
import { useAdminForm } from '@/hooks/useAdminForm'
import { useFocusReturn, useFocusTrap } from '@/hooks/useFocusTrap'
import { useRun } from '@/hooks/useRun'
import { blockFormSchema } from '@/utils/blockInput'

import { type AdBlock, type PanelImage, type Place, placeNames } from '../adBlock'
import { BlockFields, type Images, newTitles } from './BlockFields'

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

const ease: [number, number, number, number] = [0.2, 0, 0, 1]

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

/** The drawer's frame: the header with Guardar and ✕, the fields, and the windows that open over it. */
function Drawer({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { block, location, position } = editing
  const toast = useToast()
  const reduce = useReducedMotion()
  const titleId = useId()
  const formId = useId()
  const { pending, run } = useRun()
  const [images, setImages] = useState<Images>({
    image: block?.image ?? null,
    phoneImage: block?.phoneImage ?? null,
  })
  const [photo, setPhoto] = useState<'main' | 'phone'>()
  const [confirming, setConfirming] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const { form, action, handleSubmitWithAction } = useAdminForm(saveBlockAction, blockFormSchema, {
    defaultValues: {
      id: block?.id,
      location,
      type: block?.type,
      name: block && block.type !== 'widget' ? block.name : '',
      widget: block?.widget ?? null,
      link: block?.link ?? '',
      startDate: block?.startDate ?? '',
      endDate: block?.endDate ?? '',
      slots: block?.slots ?? 1,
      imageId: block?.image?.id ?? null,
      phoneImageId: block?.phoneImage?.id ?? null,
    },
    onSaved: () => {
      onClose()
      return 'Cambios guardados'
    },
  })
  const { confirmLeave, asking } = useConfirmLeave()
  const requestClose = () => confirmLeave(onClose)

  // From app-dialog-5: focus inside, Tab stays inside, Esc closes (asking first), focus goes back where it was. While
  // a window opens over the drawer, that window owns Esc and Tab.
  useFocusTrap(panelRef, {
    active: !(asking || confirming || photo !== undefined),
    onEscape: requestClose,
  })
  useFocusReturn()

  const pickImage = (which: 'image' | 'phoneImage', image: PanelImage | null) => {
    setImages((all) => ({ ...all, [which]: image }))
    form.setValue(which === 'image' ? 'imageId' : 'phoneImageId', image?.id ?? null, {
      shouldDirty: true,
    })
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

  const [type, slots] = useWatch({ control: form.control, name: ['type', 'slots'] })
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
        : photoShapes.side(slots ?? 1)

  return (
    <>
      <motion.div
        aria-hidden="true"
        className="fixed inset-0 z-30 bg-black/25 dark:bg-black/60"
        onClick={requestClose}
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
            <button
              type="submit"
              form={formId}
              className="btn px-3.5 py-2"
              disabled={pending || action.isPending}
            >
              Guardar
            </button>
          )}
          <button
            type="button"
            aria-label="Cerrar"
            onClick={requestClose}
            className="grid size-8 cursor-pointer place-items-center rounded-ui text-muted hover:bg-chip hover:text-fg"
          >
            <Icon icon={Cancel01Icon} size={20} />
          </button>
        </header>

        <AdminForm form={form} onSubmit={handleSubmitWithAction} id={formId} className="grid gap-4">
          <BlockFields
            editing={editing}
            images={images}
            pending={pending}
            run={run}
            onPhoto={setPhoto}
            onRemovePhoneImage={() => pickImage('phoneImage', null)}
            onDelete={() => setConfirming(true)}
          />
        </AdminForm>
      </motion.div>

      {/* Outside the drawer: its slide (a transform) would trap these fixed windows inside it. */}
      <PhotoWindow
        open={photo !== undefined}
        shape={shape}
        onClose={() => setPhoto(undefined)}
        onSave={(image) => {
          const saved = { id: image.id, url: image.url, width: image.width, height: image.height }
          pickImage(photo === 'phone' ? 'phoneImage' : 'image', saved)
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
    </>
  )
}
