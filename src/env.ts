import { createEnv } from "@t3-oss/env-nextjs";
import * as z from "zod";

export const env = createEnv({
  server: {
    SITE_URL: z.url(),
  },
  runtimeEnv: {
    SITE_URL: process.env.SITE_URL,
  },
});
