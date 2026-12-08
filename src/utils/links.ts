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

// The networks a "Video o red social" block accepts (#107), with the addresses each one uses.
const embedNetworks = {
  YouTube: ['youtube.com', 'youtu.be'],
  Instagram: ['instagram.com'],
  X: ['x.com', 'twitter.com'],
  Facebook: ['facebook.com', 'fb.watch'],
}

/** The network a video or social post link belongs to, or undefined for any other link. */
export const embedNetwork = (url: string) =>
  (Object.keys(embedNetworks) as (keyof typeof embedNetworks)[]).find((network) =>
    isLinkTo(url, embedNetworks[network]),
  )
