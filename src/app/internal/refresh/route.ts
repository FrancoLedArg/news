import { checkWidgets } from '@/utils/db/widgetChecks'
import { fromTimer } from '@/utils/fromTimer'

/**
 * The timer's private address (ADR 0013): `POST` with `Authorization: Bearer <REFRESH_SECRET>`. It checks the
 * weather and the dollar; each check, good or failed, is saved and refreshes the whole site (`addWidgetCheck`), so
 * the site is refreshed even when both checks failed. Caddy answers 404 for it from the internet.
 */
export async function POST(req: Request): Promise<Response> {
  if (!fromTimer(req)) return new Response('No autorizado.', { status: 401 })
  const read = await checkWidgets()
  console.info('Refreshed the readings and the site', read)
  return Response.json(read)
}
