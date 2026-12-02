import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { fromTimer } from '@/lib/fromTimer'
import { refreshReadings } from '@/lib/readings'
import { refreshSite } from '@/lib/refreshSite'

/**
 * The timer's private address (ADR 0013): `POST` with `Authorization: Bearer <REFRESH_SECRET>`. It reads the weather
 * and the dollar, then always refreshes the whole site, even when both reads failed. Caddy answers 404 for it from
 * the internet.
 */
export async function POST(req: Request): Promise<Response> {
  if (!fromTimer(req)) return new Response('No autorizado.', { status: 401 })
  const payload = await getPayload({ config })
  const read = await refreshReadings(payload)
  refreshSite({ req: await createLocalReq({}, payload) })
  payload.logger.info(read, 'Refreshed the readings and the site')
  return Response.json(read)
}
