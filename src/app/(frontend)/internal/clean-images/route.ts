import config from '@payload-config'
import { getPayload } from 'payload'

import { cleanUpImages } from '@/lib/cleanUpImages'
import { fromTimer } from '@/lib/fromTimer'

/**
 * The nightly clean-up's private address (#109): `POST` with `Authorization: Bearer <REFRESH_SECRET>`, called by the
 * cron container at 4:00. Caddy answers 404 for it from the internet.
 */
export async function POST(req: Request): Promise<Response> {
  if (!fromTimer(req)) return new Response('No autorizado.', { status: 401 })
  const payload = await getPayload({ config })
  const deleted = await cleanUpImages(payload)
  payload.logger.info({ deleted }, 'Deleted the images nothing points to')
  return Response.json({ deleted })
}
