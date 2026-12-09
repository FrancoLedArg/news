import { createEnv } from '@t3-oss/env-nextjs'
import * as z from 'zod'

/** The server's settings from `.env` (`.env.example` lists them), checked once when the app starts. */
export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    // The public address of the site: logins, email links, share links. Localhost in dev; production must set it
    // (checked at start, src/instrumentation.ts).
    SITE_URL: z.url().default('http://localhost:3000'),
    // Checked by the private /internal addresses the timer calls (ADR 0013). Empty: every call is refused.
    REFRESH_SECRET: z.string().default(''),
    // The folder with the uploaded images (#168), from the app's folder. Tests use their own, which they empty.
    MEDIA_DIR: z.string().default('media'),
    // Signs the staff login cookies (Better Auth, ADR 0017).
    BETTER_AUTH_SECRET: z.string().min(32),
    // The staff login email (ADR 0017). Empty in development: the link and code go to the server log instead. With a
    // key, EMAIL_FROM_ADDRESS is required (checked at start).
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM_ADDRESS: z.email().optional(),
    // Only for a new, empty database: this address becomes the first staff member, an admin.
    FIRST_STAFF_EMAIL: z.email().optional(),
  },
  experimental__runtimeEnv: process.env,
  emptyStringAsUndefined: true,
  // The Docker image is built without secrets; the running app still checks them.
  skipValidation: Boolean(process.env.SKIP_ENV_VALIDATION),
})
