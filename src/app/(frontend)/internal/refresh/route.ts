import { createHash, timingSafeEqual } from 'node:crypto'

import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { deleteEmptyDrafts } from '@/lib/emptyDrafts'
import { refreshReadings } from '@/lib/readings'
import { refreshSite } from '@/lib/refreshSite'

// Hashing first gives equal lengths, so the comparison takes the same time whatever was sent.
const digest = (value: string) => createHash('sha256').update(value).digest()

/**
 * The timer's private address (ADR 0013): `POST` with `Authorization: Bearer <REFRESH_SECRET>`. It reads the weather
 * and the dollar, then always refreshes the whole site, even when both reads failed. It also deletes posts nobody
 * started (#70). Caddy answers 404 for it from the internet.
 */
export async function POST(req: Request): Promise<Response> {
  const secret = process.env.REFRESH_SECRET
  const given = req.headers.get('authorization') ?? ''
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return new Response('No autorizado.', { status: 401 })
  }
  const payload = await getPayload({ config })
  const read = await refreshReadings(payload)
  const emptyDraftsDeleted = await deleteEmptyDrafts(payload)
  refreshSite({ req: await createLocalReq({}, payload) })
  payload.logger.info({ ...read, emptyDraftsDeleted }, 'Refreshed the readings and the site')
  return Response.json(read)
}
