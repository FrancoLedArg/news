import config from '@payload-config'
import { getPayload } from 'payload'

import { addShare, addVisit, networks, placeOf, sources } from '@/lib/readerCounts'

// Simple rules (ADR 0010): known crawlers, preview fetchers and headless browsers, and requests with no browser name.
const bot = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|^$/i
const phone = /mobi|android|iphone|ipad/i

const isPost = (value: unknown): value is number => Number.isInteger(value) && Number(value) > 0
const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  list.includes(value as T)

/**
 * The browser reports each page view and share click here (ADR 0010), with `navigator.sendBeacon` and a JSON body:
 * - a page view: `{ "source": "google" }`, plus `"post": <id>` on a post page;
 * - a share click: `{ "post": <id>, "network": "whatsapp" }`.
 * Device and place come from the request, and nothing about the reader is stored.
 */
export async function POST(req: Request): Promise<Response> {
  let body: { post?: unknown; source?: unknown; network?: unknown }
  try {
    body = JSON.parse(await req.text())
  } catch {
    return new Response('JSON inválido.', { status: 400 })
  }
  const { post, source, network } = body ?? {}
  const agent = req.headers.get('user-agent') ?? ''
  const done = new Response(null, { status: 204 })

  if (isPost(post) && oneOf(networks, network)) {
    if (!bot.test(agent)) await addShare(await getPayload({ config }), post, network)
    return done
  }
  if ((post === undefined || isPost(post)) && oneOf(sources, source)) {
    if (!bot.test(agent)) {
      const visit = { post, source, device: phone.test(agent) ? 'phone' : 'computer' } as const
      await addVisit(await getPayload({ config }), { ...visit, place: placeOf(req.headers) })
    }
    return done
  }
  return new Response('Datos inválidos.', { status: 400 })
}
