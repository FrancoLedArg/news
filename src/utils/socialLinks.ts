import * as z from 'zod'

import { isLinkTo } from './links'

/** The site's networks (Datos del sitio, #113), with the addresses each one's links use. */
export const socialNetworks = {
  youtube: { label: 'YouTube', domains: ['youtube.com', 'youtu.be'] },
  instagram: { label: 'Instagram', domains: ['instagram.com'] },
  facebook: { label: 'Facebook', domains: ['facebook.com'] },
} as const

type Network = keyof typeof socialNetworks

const link = (network: Network) => {
  const { label, domains } = socialNetworks[network]
  return z
    .string()
    .trim()
    .refine((url) => url === '' || isLinkTo(url, [...domains]), {
      error: `Debe ser un enlace de ${label} (${domains.join(' o ')}).`,
    })
}

/** The Redes form: one field per network, each taking only its own network's links; empty = not shown on the site. */
export const socialLinksSchema = z.object({
  youtube: link('youtube'),
  instagram: link('instagram'),
  facebook: link('facebook'),
})

export type SocialLinksForm = z.infer<typeof socialLinksSchema>
