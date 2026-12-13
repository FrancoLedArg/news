import "dotenv/config";

import { env } from "@/env";

import { migrateDatabase } from "./database";

await migrateDatabase(env.DATABASE_URL);
