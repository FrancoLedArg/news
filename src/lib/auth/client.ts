import { createAuthClient } from 'better-auth/react'
import { emailOTPClient } from 'better-auth/client/plugins'

/** Better Auth in the browser: only the login screen uses it (email → code). Talks to /api/auth on this address. */
export const authClient = createAuthClient({ plugins: [emailOTPClient()] })
