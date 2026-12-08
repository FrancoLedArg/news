import { asc } from 'drizzle-orm'

import { db } from '@/lib/db'
import { socialLinks } from '@/lib/db/schema'
import { refreshSite } from '@/utils/refreshSite'

type Network = (typeof socialLinks.$inferSelect)['network']

/** The site's social links, one per network that has one (#166). */
export function readSocialLinks() {
  return db
    .select({ network: socialLinks.network, url: socialLinks.url })
    .from(socialLinks)
    .orderBy(asc(socialLinks.network))
}

/**
 * Saves a network's link. shortcut: no check that the link belongs to that network yet; ticket 10 (#182) adds it
 * here, with removing a link.
 */
export async function setSocialLink(network: Network, url: string) {
  await db
    .insert(socialLinks)
    .values({ network, url })
    .onConflictDoUpdate({ target: socialLinks.network, set: { url, updatedAt: new Date() } })
  refreshSite()
}
