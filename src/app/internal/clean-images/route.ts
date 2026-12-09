import { cleanUpImages } from '@/utils/db/images'
import { fromTimer } from '@/utils/fromTimer'

/**
 * The nightly image clean-up (#168): the cron container calls it at 4:00 in Argentina with `POST` and
 * `Authorization: Bearer <REFRESH_SECRET>`. Caddy answers 404 for it from the internet.
 */
export async function POST(req: Request): Promise<Response> {
  if (!fromTimer(req)) return new Response('No autorizado.', { status: 401 })
  const deleted = await cleanUpImages()
  console.info('Cleaned up unused images', deleted)
  return Response.json(deleted)
}
