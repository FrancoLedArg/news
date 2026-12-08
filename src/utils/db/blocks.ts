import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'

import { db } from '@/lib/db'
import { blocks } from '@/lib/db/schema'
import { type BlockFormInput, blockFormSchema } from '@/utils/blockInput'
import { blockStatus, fitsIn, onSite } from '@/utils/blockStatus'
import { refreshSite } from '@/utils/refreshSite'

type Location = (typeof blocks.$inferSelect)['location']
type Widget = NonNullable<(typeof blocks.$inferSelect)['widget']>

/** A widget's fixed height in the side column, in slots (#93). Ads and promos take the height staff give them. */
export const widgetSlots: Record<Widget, number> = { weather: 1, dollar: 1, mostRead: 2 }

/** The blocks readers see in a place at a moment, in staff's order, with their images. */
export async function blocksOnSite(location: Location, now: Date) {
  const rows = await db.query.blocks.findMany({
    where: and(eq(blocks.location, location), eq(blocks.active, true), isNull(blocks.deletedAt)),
    orderBy: [asc(blocks.position), asc(blocks.id)],
    with: { image: true, phoneImage: true },
  })
  return rows.filter((block) => blockStatus(block, now) === onSite)
}

/** Every block outside the Papelera, with what its state needs (`adState` in src/utils/blockStatus.ts). */
export function blockRuns() {
  return db
    .select({
      type: blocks.type,
      active: blocks.active,
      startDate: blocks.startDate,
      endDate: blocks.endDate,
    })
    .from(blocks)
    .where(isNull(blocks.deletedAt))
}

export type SiteBlock = Awaited<ReturnType<typeof blocksOnSite>>[number]

// Last in a place, Papelera rows included so a restored block never shares a number.
const lastIn = (location: Location) =>
  sql<number>`(select coalesce(max(position), 0) + 1 from blocks where location = ${location})`

/** Every block outside the Papelera, with its images, each place in staff's order: the ads map and Terminadas (#111). */
export function blocksForMap() {
  return db.query.blocks.findMany({
    where: isNull(blocks.deletedAt),
    orderBy: [asc(blocks.location), asc(blocks.position), asc(blocks.id)],
    with: { image: true, phoneImage: true },
  })
}

export type MapRow = Awaited<ReturnType<typeof blocksForMap>>[number]

/** The blocks' Papelera (`/publicidad?estado=papelera`), the last one sent first. */
export function blocksInTrash() {
  return db.query.blocks.findMany({
    where: isNotNull(blocks.deletedAt),
    orderBy: [desc(blocks.deletedAt), desc(blocks.id)],
  })
}

/**
 * The ad panel's Guardar (#111): a new block goes last in its place; an edit keeps its place and position, and a
 * widget stays a widget. Checks `blockFormSchema` (throws a ZodError with the Spanish messages). The fixed widget
 * heights, and the phone image (banner only), are applied here.
 */
export async function saveBlock(input: BlockFormInput) {
  const block = blockFormSchema.parse(input)
  const old = block.id
    ? await db.query.blocks.findFirst({ where: eq(blocks.id, block.id) })
    : undefined
  if (block.id && !old) throw new Error('El bloque ya no existe.')
  const location = old?.location ?? block.location
  if (old && (old.type === 'widget') !== (block.type === 'widget'))
    throw new Error('Un widget no puede cambiar de tipo.')
  if (!fitsIn(block.type, location)) throw new Error('Un widget va solo en la columna lateral.')

  const widget = block.type === 'widget'
  const values = {
    type: block.type,
    advertiser: block.type === 'ad' ? block.name : null,
    name: block.type === 'promo' ? block.name : null,
    widget: widget ? block.widget : null,
    link: widget ? null : block.link || null,
    startDate: widget ? null : block.startDate || null,
    endDate: widget ? null : block.endDate || null,
    imageId: widget ? null : block.imageId,
    phoneImageId: !widget && location === 'banner' ? block.phoneImageId : null,
    slots:
      block.widget && widget ? widgetSlots[block.widget] : location === 'side' ? block.slots : 1,
  }
  const [row] = old
    ? await db.update(blocks).set(values).where(eq(blocks.id, old.id)).returning()
    : await db
        .insert(blocks)
        .values({ ...values, location, position: lastIn(location) })
        .returning()
  refreshSite()
  return row
}

/** Desactivar / Activar, saved at once from the panel's state box (#111). */
export async function setBlockActive(id: number, active: boolean) {
  await db.update(blocks).set({ active }).where(eq(blocks.id, id))
  refreshSite()
}

/**
 * Saves a drop on the map (#111): `ids` are the place's blocks on the map, in their new order; positions become
 * 1, 2, 3…, and the place's blocks off the map (Terminadas) follow in their old order. A block from another place,
 * the Papelera or sent twice means the map is out of date: nothing is saved.
 */
export async function moveBlocks(location: Location, ids: number[]) {
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: blocks.id, position: blocks.position })
      .from(blocks)
      .where(and(eq(blocks.location, location), isNull(blocks.deletedAt)))
      .orderBy(asc(blocks.position), asc(blocks.id))
    const here = new Set(rows.map((r) => r.id))
    if (new Set(ids).size !== ids.length || ids.some((id) => !here.has(id)))
      throw new Error('Otra persona cambió el mapa. Recargue la página.')
    const order = [...ids, ...rows.map((r) => r.id).filter((id) => !ids.includes(id))]
    for (const [i, id] of order.entries()) {
      if (rows.find((r) => r.id === id)?.position !== i + 1)
        await tx
          .update(blocks)
          .set({ position: i + 1 })
          .where(eq(blocks.id, id))
    }
  })
  refreshSite()
}

/** Eliminar in the panel: the block goes to the Papelera and leaves the site (#111). */
export async function trashBlock(id: number) {
  await db.update(blocks).set({ deletedAt: new Date() }).where(eq(blocks.id, id))
  refreshSite()
}

/** Restaurar: back as Inactiva, last in its place (#170). Deshacer right after a send (`asBefore`): back as it was. */
export async function restoreBlocks(ids: number[], { asBefore = false } = {}) {
  const trashed = and(inArray(blocks.id, ids), isNotNull(blocks.deletedAt))
  if (asBefore) await db.update(blocks).set({ deletedAt: null }).where(trashed)
  else {
    // One at a time, so each restored block gets its own last place.
    const rows = await db
      .select({ id: blocks.id, location: blocks.location })
      .from(blocks)
      .where(trashed)
    for (const row of rows) {
      await db
        .update(blocks)
        .set({ deletedAt: null, active: false, position: lastIn(row.location) })
        .where(eq(blocks.id, row.id))
    }
  }
  refreshSite()
}

/** Eliminar para siempre, only for blocks already in the Papelera. Their images go in the nightly clean-up. */
export async function deleteBlocksForever(ids: number[]) {
  await db.delete(blocks).where(and(inArray(blocks.id, ids), isNotNull(blocks.deletedAt)))
  refreshSite()
}

/** Duplicar (the panel's ⋯): the same block, switched off, last in its place. */
export async function duplicateBlock(id: number) {
  const old = await db.query.blocks.findFirst({ where: eq(blocks.id, id) })
  if (!old) throw new Error('El bloque ya no existe.')
  const { id: _id, position: _position, createdAt: _c, updatedAt: _u, deletedAt: _d, ...copy } = old
  const [row] = await db
    .insert(blocks)
    .values({ ...copy, active: false, position: lastIn(old.location) })
    .returning()
  refreshSite()
  return row
}

/** Creates a block, last in its place. shortcut: no checks, for the seed and tests; the panel uses `saveBlock`. */
export async function addBlock(
  block: Omit<typeof blocks.$inferInsert, 'id' | 'position' | 'createdAt' | 'updatedAt'>,
) {
  const [row] = await db
    .insert(blocks)
    .values({
      ...block,
      slots: block.widget ? widgetSlots[block.widget] : block.slots,
      position: lastIn(block.location),
    })
    .returning()
  refreshSite()
  return row
}
