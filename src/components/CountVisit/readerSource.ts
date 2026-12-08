import type { Source } from '@/utils/readerCounts'

const named = ['whatsapp', 'facebook', 'google'] as const

/** The named source in a host or tag, as a whole word: `l.facebook.com`, `com.whatsapp`, `Facebook`. */
const nameIn = (text: string) =>
  named.find((name) => new RegExp(`(^|\\.)${name}(\\.|$)`, 'i').test(text))

/**
 * Where a reader came from (ADR 0010), for the browser: a link's `utm_source` or Facebook's `fbclid`, else the page
 * before (`document.referrer`, an app's `android-app://` name included), else Directo.
 */
export function readerSource(referrer: string, search: string): Source {
  const query = new URLSearchParams(search)
  const tagged =
    nameIn(query.get('utm_source') ?? '') ?? (query.has('fbclid') ? 'facebook' : undefined)
  if (tagged) return tagged
  if (!referrer) return 'direct'
  return nameIn(URL.canParse(referrer) ? new URL(referrer).host : '') ?? 'other'
}
