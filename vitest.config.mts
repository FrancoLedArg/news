import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    // Every file starts Payload, which pushes the schema into the shared database; in parallel they race on an empty one.
    fileParallelism: false,
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/int/**/*.int.spec.ts', 'src/**/*.test.{ts,tsx}'],
    // payload-auth ships extensionless ESM imports that only a bundler resolves, so Vite transforms it.
    server: { deps: { inline: ['payload-auth'] } },
  },
})
