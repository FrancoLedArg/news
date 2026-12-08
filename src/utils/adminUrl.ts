/**
 * The admin's address for a site address (ADR 0018): `https://botica.com.ar` → `https://admin.botica.com.ar`, and
 * locally `http://localhost:3000` → `http://admin.localhost:3000`. A leading `www.` is dropped first.
 */
export function adminUrl(siteUrl: string) {
  const url = new URL(siteUrl)
  url.hostname = `admin.${url.hostname.replace(/^www\./, '')}`
  return url.origin
}

/** True when a request's Host header is the admin's address. */
export const isAdminHost = (host: string | null) => Boolean(host?.startsWith('admin.'))

/**
 * Where to go after logging in: only a path on the admin itself, so a crafted `?redirect=` can't send staff to
 * another site. Anything else, or nothing, means the start screen.
 */
export function safeRedirect(value: string | string[] | undefined) {
  if (typeof value !== 'string') return '/'
  // `//evil.com` and `/\evil.com` are other sites to a browser; tabs and newlines are dropped by URL parsers.
  if (!value.startsWith('/') || /^\/[/\\]/.test(value) || /[\s\\]/.test(value)) return '/'
  return value
}
