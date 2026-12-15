import "dotenv/config";
import { defineConfig } from "drizzle-kit";

import { env } from "./src/env";

export default defineConfig({
  dialect: "postgresql",
  schema: ["./src/lib/db/schema.ts", "./src/lib/db/authSchema.ts"],
  out: "./src/lib/db/migrations",
  casing: "snake_case",
  dbCredentials: { url: env.DATABASE_URL },
});
