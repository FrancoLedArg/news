import { createEnv } from '@t3-oss/env-nextjs'
import * as z from 'zod'

/** The server's settings from `.env` (`.env.example` lists them), checked once when the app starts. */
export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    // The public address of the site, used in link previews. shortcut: localhost by default, set it before launch.
    SITE_URL: z.url().default('http://localhost:3000'),
    // Checked by the private /internal addresses the timer calls (ADR 0013). Empty: every call is refused.
    REFRESH_SECRET: z.string().default(''),
  },
  experimental__runtimeEnv: process.env,
  emptyStringAsUndefined: true,
  // The Docker image is built without secrets; the running app still checks them.
  skipValidation: Boolean(process.env.SKIP_ENV_VALIDATION),
})
