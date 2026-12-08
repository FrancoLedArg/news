import { and, asc, eq, isNull, sql } from 'drizzle-orm'

import { db } from '@/lib/db'
import { blocks } from '@/lib/db/schema'
import { blockStatus, onSite } from '@/utils/blockStatus'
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

/**
 * Creates a block, last in its place. shortcut: no checks yet, for the seed and tests; ticket 8 (#180) adds the ad
 * panel's rules, moving and the Papelera here.
 */
export async function addBlock(
  block: Omit<typeof blocks.$inferInsert, 'id' | 'position' | 'createdAt' | 'updatedAt'>,
) {
  const [row] = await db
    .insert(blocks)
    .values({
      ...block,
      slots: block.widget ? widgetSlots[block.widget] : block.slots,
      position: sql`(select coalesce(max(position), 0) + 1 from blocks where location = ${block.location})`,
    })
    .returning()
  refreshSite()
  return row
}
