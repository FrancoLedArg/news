import {
  APIError,
  commitTransaction,
  initTransaction,
  killTransaction,
  type Payload,
  type PayloadRequest,
} from 'payload'
import { generateNKeysBetween } from 'payload/shared'

import type { Block } from '@/payload-types'

/** The ads map's address inside the admin. */
export const adsMapPath = '/mapa-publicidad'

export const changedByOthers = 'Otra persona cambió el mapa. Recargá para ver los cambios.'
const invalidChanges = 'Cambios del mapa no válidos.'

// Any create, edit or delete changes this, so a save can tell the map it was opened on is out of date.
const versionOf = (blocks: Pick<Block, 'id' | 'updatedAt'>[]) =>
  blocks
    .map((b) => `${b.id}:${b.updatedAt}`)
    .sort()
    .join(',')

const allBlocks = (payload: Payload, depth: number, req?: PayloadRequest) =>
  payload
    .find({ collection: 'blocks', sort: '_order', pagination: false, depth, req })
    .then((r) => r.docs)

/** Every block in each location, in the site's order, and the version the map was opened on. */
export async function readAdsMap(payload: Payload) {
  const blocks = await allBlocks(payload, 1)
  return {
    version: versionOf(blocks),
    banner: blocks.filter((b) => b.location === 'banner'),
    side: blocks.filter((b) => b.location === 'side'),
  }
}

const isIdList = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every(Number.isInteger)

/**
 * Applies the map's moves and deletes all at once, or none. `banner` and `side` list the remaining blocks in their
 * new order; together with `deleted` they name every block exactly once. Refused when the map is out of date.
 */
export async function saveAdsMap(req: PayloadRequest, input: unknown) {
  const { version, banner, side, deleted } = (input ?? {}) as Record<string, unknown>
  if (typeof version !== 'string' || !isIdList(banner) || !isIdList(side) || !isIdList(deleted)) {
    throw new APIError(invalidChanges, 400)
  }
  const { payload } = req
  const ownsTransaction = await initTransaction(req)
  try {
    // shortcut: two saves in the same instant can both pass this check; lock the rows if staff ever hit it.
    const current = await allBlocks(payload, 0, req)
    if (versionOf(current) !== version) throw new APIError(changedByOthers, 409)
    const named = [...banner, ...side, ...deleted]
    if (named.length !== current.length || new Set(named).size !== named.length) {
      throw new APIError(invalidChanges, 400)
    }
    const byId = new Map(current.map((b) => [b.id, b]))
    if (!named.every((id) => byId.has(id))) throw new APIError(invalidChanges, 400)

    for (const id of deleted) await payload.delete({ collection: 'blocks', id, req })
    const placed = [
      ...banner.map((id) => ({ id, location: 'banner' as const })),
      ...side.map((id) => ({ id, location: 'side' as const })),
    ]
    const keys = generateNKeysBetween(null, null, placed.length)
    for (const [i, { id, location }] of placed.entries()) {
      const block = byId.get(id)!
      if (block.location === location && block._order === keys[i]) continue
      await payload.update({ collection: 'blocks', id, data: { location, _order: keys[i] }, req })
    }
    if (ownsTransaction) await commitTransaction(req)
  } catch (error) {
    if (ownsTransaction) await killTransaction(req)
    throw error
  }
}
