import { createEnv } from "@t3-oss/env-nextjs";
import * as z from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    POSTGRES_PASSWORD: z.string().min(1),
    SITE_URL: z.url(),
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
  },
});
