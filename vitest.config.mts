import "dotenv/config";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

import { testDatabaseUrl } from "./tests/helpers/testDatabase";

// Before the global setup and the workers start, so they all use the test database and photos folder.
process.env.DATABASE_URL = testDatabaseUrl(process.env.DATABASE_URL!, "_test");
process.env.MEDIA_DIR = "tests/.media_test";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    // Next.js resolves server-only by itself; outside it, this is the same empty module.
    alias: { "server-only": "next/dist/compiled/server-only/empty.js" },
    include: [
      "src/**/*.test.{ts,tsx}",
      "tests/**/*.test.ts",
      "scripts/**/*.test.ts",
    ],
    // Every test file shares the one test database.
    fileParallelism: false,
    globalSetup: [
      "./tests/helpers/testDatabase.ts",
      "./tests/helpers/emptyTestMedia.ts",
    ],
    setupFiles: ["./tests/helpers/emptyTablesAfterFile.ts"],
    env: {
      ADMIN_URL: "http://admin.localhost:3000",
      FIRST_STAFF_EMAIL: "primera@botica.test",
    },
    // Bundled by Vitest, so its next/headers import resolves and can be mocked.
    server: { deps: { inline: ["@next-safe-action/adapter-better-auth"] } },
  },
});
