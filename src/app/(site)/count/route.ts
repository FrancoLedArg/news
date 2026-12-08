import { env } from '@/config/env'
import { addShare, addVisit } from '@/utils/db/readerCounts'
import { networks, placeOf, sources } from '@/utils/readerCounts'

// Simple rules (ADR 0010): known crawlers, preview fetchers and headless browsers, and requests with no browser name.
const bot = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|^$/i
const phone = /mobi|android|iphone|ipad/i

// A view or share report is a few dozen bytes.
const maxBytes = 1024
const perMinute = 60
// shortcut: counts per process and resets on restart or deploy; move to Cloudflare rate limiting rules if abuse gets past it.
let windowStart = 0
const hits = new Map<string, number>()
const tooMany = (req: Request) => {
  if (Date.now() - windowStart > 60_000) {
    windowStart = Date.now()
    hits.clear()
  }
  // Cloudflare names the reader; without it, the first X-Forwarded-For address Caddy passes on.
  const ip =
    req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim()
  // Only behind Caddy (production) does the address name a reader: Next.js fills X-Forwarded-For with its own
  // socket's address, so in pnpm dev and the browser tests every request would share one count.
  if (!ip || env.NODE_ENV !== 'production') return false
  const seen = (hits.get(ip) ?? 0) + 1
  hits.set(ip, seen)
  return seen > perMinute
}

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
  if (tooMany(req)) return new Response('Demasiados pedidos.', { status: 429 })
  const tooBig = () => new Response('Pedido demasiado grande.', { status: 413 })
  if (Number(req.headers.get('content-length')) > maxBytes) return tooBig()
  let body: { post?: unknown; source?: unknown; network?: unknown }
  try {
    const bytes = await req.arrayBuffer()
    if (bytes.byteLength > maxBytes) return tooBig()
    body = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return new Response('JSON inválido.', { status: 400 })
  }
  const { post, source, network } = body ?? {}
  const agent = req.headers.get('user-agent') ?? ''
  const done = new Response(null, { status: 204 })

  if (isPost(post) && oneOf(networks, network)) {
    if (!bot.test(agent)) await addShare(post, network)
    return done
  }
  if ((post === undefined || isPost(post)) && oneOf(sources, source)) {
    if (!bot.test(agent)) {
      const visit = { post, source, device: phone.test(agent) ? 'phone' : 'computer' } as const
      await addVisit({ ...visit, place: placeOf(req.headers) })
    }
    return done
  }
  return new Response('Datos inválidos.', { status: 400 })
}
