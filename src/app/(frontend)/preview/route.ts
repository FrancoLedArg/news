import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'

import { isStaff } from '@/lib/preview'

// Payload's documented draft preview route (admin/preview.mdx): the admin's preview button opens it in a new tab.
export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url)
  const path = searchParams.get('path')
  const secret = process.env.PREVIEW_SECRET
  const draftModeCookie = await draftMode()

  const notAllowed = () => {
    draftModeCookie.disable()
    return new Response('No tiene permiso para ver esta vista previa.', { status: 403 })
  }

  if (!secret || searchParams.get('previewSecret') !== secret) return notAllowed()
  // Only paths on this site: "//other.site" or "/\other.site" would leave it (open redirect).
  const site = 'http://site.invalid'
  if (!path?.startsWith('/') || new URL(path, site).origin !== site) return notAllowed()
  if (!(await isStaff(req.headers))) return notAllowed()

  draftModeCookie.enable()
  redirect(path)
}
