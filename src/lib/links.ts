/** True when `url` is a web link to one of `domains` or a subdomain of it (www.youtube.com counts as youtube.com). */
export function isLinkTo(url: string, domains: string[]) {
  let link: URL
  try {
    link = new URL(url)
  } catch {
    return false
  }
  return (
    (link.protocol === 'https:' || link.protocol === 'http:') &&
    domains.some((d) => link.hostname === d || link.hostname.endsWith(`.${d}`))
  )
}
