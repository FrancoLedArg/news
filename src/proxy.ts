import { NextResponse, type NextRequest } from 'next/server'

import { isAdminHost } from '@/utils/adminUrl'

/**
 * One app, two addresses (ADR 0018). On `admin.…` every page is served from src/app/(admin)/admin/…, so the admin's
 * `/notas` is the app's `/admin/notas`; Better Auth's `/api/…` answers only there. On the main address, `/admin…`
 * and `/api/…` are not found. Logins are checked by each page and action (requireStaff), not here.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const isApi = pathname === '/api' || pathname.startsWith('/api/')

  if (isAdminHost(request.headers.get('host'))) {
    if (isApi) return NextResponse.next()
    // requireStaff sends a logged-out person to the login and back here.
    const headers = new Headers(request.headers)
    headers.set('x-admin-path', pathname + search)
    const target = new URL(`/admin${pathname === '/' ? '' : pathname}${search}`, request.url)
    return NextResponse.rewrite(target, { request: { headers } })
  }

  if (isApi || pathname === '/admin' || pathname.startsWith('/admin/'))
    // An address no route answers, so the app's own 404 page shows.
    return NextResponse.rewrite(new URL('/_not-found', request.url))
}

export const config = {
  // Not Next.js's own files, the photos or the timer's private addresses: they are the same on both addresses.
  matcher: ['/((?!_next/|media/|internal/|favicon.ico).*)'],
}
