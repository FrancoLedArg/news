import { checkWidgets } from '@/utils/db/widgetChecks'
import { fromTimer } from '@/utils/fromTimer'
import { refreshSite } from '@/utils/refreshSite'

/**
 * The timer's private address (ADR 0013): `POST` with `Authorization: Bearer <REFRESH_SECRET>`. It checks the
 * weather and the dollar, then always refreshes the whole site, even when both checks failed. Caddy answers 404 for
 * it from the internet.
 */
export async function POST(req: Request): Promise<Response> {
  if (!fromTimer(req)) return new Response('No autorizado.', { status: 401 })
  const read = await checkWidgets()
  refreshSite()
  console.info('Refreshed the readings and the site', read)
  return Response.json(read)
}
