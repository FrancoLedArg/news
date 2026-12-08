import { toNextJsHandler } from 'better-auth/next-js'

import { auth } from '@/lib/auth'

// Better Auth's own addresses (login code, session), answered only on the admin's address (src/proxy.ts).
export const { GET, POST } = toNextJsHandler(auth)
