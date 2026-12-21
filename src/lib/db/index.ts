import { drizzle } from "drizzle-orm/node-postgres";

import { env } from "@/env";

import { authRelations } from "./authSchema";
import { relations } from "./relations";

export const db = drizzle({
  connection: env.DATABASE_URL,
  relations: { ...relations, ...authRelations },
});
