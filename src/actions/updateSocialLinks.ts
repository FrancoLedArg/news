'use server'

import { staffAction } from '@/lib/safeAction'
import { saveSocialLinks } from '@/utils/db/socialLinks'
import { socialLinksSchema } from '@/utils/socialLinks'

/** Guardar on Datos del sitio: saves Redes (#113), which refreshes the site's header and footer. */
export const updateSocialLinks = staffAction
  .metadata({ permission: { siteData: ['manage'] } })
  .inputSchema(socialLinksSchema)
  .action(async ({ parsedInput }) => {
    await saveSocialLinks(parsedInput)
    return parsedInput
  })
