/**
 * Reader statistics (ADR 0010): running totals per Argentina day, never one row per visit, no IPs, no cookies.
 * This is the pure part; src/utils/db/readerCounts.ts reads and writes the totals.
 * - Site-wide, every counted page: visits by `source`, by `device` and by `place` (province, or country outside
 *   Argentina).
 * - Per post: visits by `source`, and share clicks by `share` network.
 */
export const sources = ['whatsapp', 'facebook', 'google', 'direct', 'other'] as const
export const networks = ['whatsapp', 'facebook', 'copy', 'device'] as const
export type Source = (typeof sources)[number]
export type Network = (typeof networks)[number]

export type SiteKind = 'source' | 'device' | 'place'
export type PostKind = 'source' | 'share'

// ISO 3166-2:AR letters, as Cloudflare's cf-region-code sends them.
const provinces: Record<string, string> = {
  A: 'Salta',
  B: 'Buenos Aires',
  C: 'Ciudad de Buenos Aires',
  D: 'San Luis',
  E: 'Entre Ríos',
  F: 'La Rioja',
  G: 'Santiago del Estero',
  H: 'Chaco',
  J: 'San Juan',
  K: 'Catamarca',
  L: 'La Pampa',
  M: 'Mendoza',
  N: 'Misiones',
  P: 'Formosa',
  Q: 'Neuquén',
  R: 'Río Negro',
  S: 'Santa Fe',
  T: 'Tucumán',
  U: 'Chubut',
  V: 'Tierra del Fuego',
  W: 'Corrientes',
  X: 'Córdoba',
  Y: 'Jujuy',
  Z: 'Santa Cruz',
}

/**
 * Where a visit came from, by Cloudflare's location headers: the province name in Argentina, `AR` when the province
 * is unknown, the country code elsewhere, and Cloudflare's `XX` when nothing is known.
 */
export function placeOf(headers: Headers) {
  const country = headers.get('cf-ipcountry')?.toUpperCase() ?? ''
  if (!/^[A-Z][A-Z0-9]$/.test(country)) return 'XX'
  if (country !== 'AR') return country
  const code = (headers.get('cf-region-code') ?? '').toUpperCase().replace(/^AR-/, '')
  return provinces[code] ?? 'AR'
}
