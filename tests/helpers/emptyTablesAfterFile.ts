import { afterAll } from "vitest";

import { env } from "@/env";

import { emptyTables } from "../../scripts/database";

// Every test file starts from an empty database, whatever the files before it wrote.
afterAll(async () => {
  await emptyTables(env.DATABASE_URL);
});
