import { createEnv } from "@t3-oss/env-nextjs";
import * as z from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    POSTGRES_PASSWORD: z.string().min(1),
    SITE_URL: z.url(),
    ADMIN_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    EMAIL_FROM_ADDRESS: z.email(),
    RESEND_API_KEY: z.string().regex(/^re_\w+$/),
    FIRST_STAFF_EMAIL: z.email().optional(),
    MEDIA_DIR: z.string().default("media"),
  },
  shared: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
  },
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    POSTGRES_PASSWORD: process.env.POSTGRES_PASSWORD,
    SITE_URL: process.env.SITE_URL,
    ADMIN_URL: process.env.ADMIN_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    EMAIL_FROM_ADDRESS: process.env.EMAIL_FROM_ADDRESS,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    FIRST_STAFF_EMAIL: process.env.FIRST_STAFF_EMAIL,
    MEDIA_DIR: process.env.MEDIA_DIR,
  },
  emptyStringAsUndefined: true,
});
