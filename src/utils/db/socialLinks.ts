import { asc, eq } from 'drizzle-orm'

import { db } from '@/lib/db'
import { socialLinks } from '@/lib/db/schema'
import { refreshSite } from '@/utils/refreshSite'
import { type SocialLinksForm, socialLinksSchema } from '@/utils/socialLinks'
import { cache } from 'react'

type Network = (typeof socialLinks.$inferSelect)['network']

/** The site's social links, one per network that has one (#166). */
// cache(): the header and the footer both read them while one page renders.
export const readSocialLinks = cache(async () => {
  return db
    .select({ network: socialLinks.network, url: socialLinks.url })
    .from(socialLinks)
    .orderBy(asc(socialLinks.network))
})

/**
 * Saves the Redes form (#113): each network given gets its link, and an empty one loses it (not shown on the site).
 * Throws on a link to another site, and then saves nothing.
 */
export async function saveSocialLinks(links: Partial<SocialLinksForm>) {
  const checked = socialLinksSchema.partial().parse(links)
  await db.transaction(async (tx) => {
    for (const [network, url] of Object.entries(checked) as [Network, string][]) {
      if (url)
        await tx
          .insert(socialLinks)
          .values({ network, url })
          .onConflictDoUpdate({ target: socialLinks.network, set: { url, updatedAt: new Date() } })
      else await tx.delete(socialLinks).where(eq(socialLinks.network, network))
    }
  })
  refreshSite()
}

/** Saves one network's link, with the same check (the seed and tests). */
export const setSocialLink = (network: Network, url: string) => saveSocialLinks({ [network]: url })
