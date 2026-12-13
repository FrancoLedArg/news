import "dotenv/config";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

import { testDatabaseUrl } from "./tests/helpers/testDatabase";

// Before the global setup and the workers start, so they all use the test database.
process.env.DATABASE_URL = testDatabaseUrl(process.env.DATABASE_URL!, "_test");

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"],
    // Every test file shares the one test database.
    fileParallelism: false,
    globalSetup: ["./tests/helpers/testDatabase.ts"],
  },
});
