import { APIError, type Payload, type PayloadRequest } from 'payload'
import { generateKeyBetween } from 'payload/shared'

import { adState } from '@/lib/blockStatus'
import type { Block } from '@/payload-types'

/** The ads map's address inside the admin, and its page of ended ads. */
export const adsMapPath = '/mapa-publicidad'
export const endedAdsPath = `${adsMapPath}/terminadas`

export const changedByOthers =
  'Otra persona cambió el mapa. Recargue la página para ver los cambios.'

// Any create, edit or delete changes this; the map starts again from the server's copy when it does.
const versionOf = (blocks: Pick<Block, 'id' | 'updatedAt'>[]) =>
  blocks
    .map((b) => `${b.id}:${b.updatedAt}`)
    .sort()
    .join(',')

/**
 * The blocks on the map, in each place in the site's order, and the ended ones (#111), newest end first. Blocks in
 * the Papelera are left out.
 */
export async function readAdsMap(payload: Payload, now: Date) {
  const { docs } = await payload.find({
    collection: 'blocks',
    sort: '_order',
    pagination: false,
    depth: 0,
  })
  const ended = (b: Block) => adState(b, now).group === 'ended'
  const live = docs.filter((b) => !ended(b))
  return {
    version: versionOf(docs),
    banner: live.filter((b) => b.location === 'banner'),
    side: live.filter((b) => b.location === 'side'),
    ended: docs.filter(ended).sort((a, b) => (a.endDate! < b.endDate! ? 1 : -1)),
  }
}

const isId = (value: unknown): value is number => Number.isInteger(value)
const isIdOrNull = (value: unknown): value is number | null => value === null || isId(value)

/**
 * Saves one drop on the map: the block goes between the blocks now `after` and `before` it in its place (null at
 * either end). Refused when those are no longer in that place, in that order, since someone else changed the map.
 */
export async function moveBlock(req: PayloadRequest, input: unknown) {
  const { id, after, before } = (input ?? {}) as Record<string, unknown>
  if (!isId(id) || !isIdOrNull(after) || !isIdOrNull(before)) {
    throw new APIError('Cambio del mapa no válido.', 400)
  }
  const find = (key: number | null) =>
    key === null
      ? null
      : req.payload
          .findByID({ collection: 'blocks', id: key, depth: 0, req, disableErrors: true })
          .then((b) => b ?? undefined)
  const [block, prev, next] = await Promise.all([find(id), find(after), find(before)])
  const samePlace = (b: Block | null | undefined) =>
    b === null || (b !== undefined && b.id !== id && b.location === block?.location)
  if (
    !block ||
    !samePlace(prev) ||
    !samePlace(next) ||
    (prev && next && prev._order! >= next._order!)
  ) {
    throw new APIError(changedByOthers, 409)
  }
  // Keys are shared by every block, ended and trashed ones included, so take the stored key right next to the
  // neighbour: the new key then never equals another block's.
  const nearest = async (key: string, side: 'after' | 'before') => {
    const { docs } = await req.payload.find({
      collection: 'blocks',
      where: { _order: side === 'after' ? { greater_than: key } : { less_than: key } },
      sort: side === 'after' ? '_order' : '-_order',
      limit: 1,
      trash: true,
      depth: 0,
      req,
    })
    return docs[0]?._order ?? null
  }
  const [low, high] = prev
    ? [prev._order!, await nearest(prev._order!, 'after')]
    : next
      ? [await nearest(next._order!, 'before'), next._order!]
      : [null, null]
  await req.payload.update({
    collection: 'blocks',
    id,
    data: { _order: generateKeyBetween(low, high) },
    req,
  })
}
