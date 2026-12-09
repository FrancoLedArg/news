import * as z from 'zod'

/** True for a full web address: only `http://` and `https://` (#166, #169). Post text links and ad links use it. */
export const isWebLink = (url: string) => z.httpUrl().safeParse(url).success
export const webLinkMessage = 'Use una dirección que empiece con http:// o https://.'

/** True when `url` is a web link to one of `domains` or a subdomain of it (www.youtube.com counts as youtube.com). */
export function isLinkTo(url: string, domains: string[]) {
  if (!isWebLink(url)) return false
  const { hostname } = new URL(url)
  return domains.some((d) => hostname === d || hostname.endsWith(`.${d}`))
}

// The networks a "Video o red social" block accepts (#107), with the addresses each one uses.
const embedNetworks = {
  YouTube: ['youtube.com', 'youtu.be'],
  Instagram: ['instagram.com'],
  X: ['x.com', 'twitter.com'],
  Facebook: ['facebook.com', 'fb.watch'],
}

export type EmbedNetwork = keyof typeof embedNetworks

/** The network a video or social post link belongs to, or undefined for any other link. */
export const embedNetwork = (url: string) =>
  (Object.keys(embedNetworks) as EmbedNetwork[]).find((network) =>
    isLinkTo(url, embedNetworks[network]),
  )
