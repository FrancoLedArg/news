import { drizzle } from "drizzle-orm/node-postgres";

import { env } from "@/env";

import * as authSchema from "./authSchema";
import * as schema from "./schema";

export const db = drizzle({
  connection: env.DATABASE_URL,
  schema: { ...schema, ...authSchema },
  casing: "snake_case",
});
