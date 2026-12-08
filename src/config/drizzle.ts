import { defineConfig } from 'drizzle-kit'

// Drizzle Kit only writes migrations (`pnpm db:generate`); the app applies them when it starts (src/lib/db/migrate.ts).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/lib/db/schema.ts',
  out: './src/lib/db/migrations',
})
