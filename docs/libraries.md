# Libraries

Each package is pinned to an exact version in `package.json` (#171): update only on purpose, with the tests. Look things up in Context7 with the ID below, and say which version you read. When Context7 has a version-specific ID for the pinned version, use that one.

| Package | Version | Context7 ID | Notes |
| --- | --- | --- | --- |
| `next` | 16.5.1 | `/vercel/next.js` | Read `node_modules/next/dist/docs/` first: it ships with the package and matches the installed version. |
| `react`, `react-dom` | 19.3.1 | `/reactjs/react.dev` | |
| `drizzle-orm` | 0.45.4 | `/drizzle-team/drizzle-orm-docs` | Stable 0.45. The docs mix in 1.0-rc pages: use `relations()`, not `defineRelations()`, and `drizzle-orm/node-postgres`. |
| `drizzle-kit` | 0.31.11 | `/drizzle-team/drizzle-orm-docs` | Only `generate` (`pnpm db:generate`). Never `push`: the app applies migrations at start. |
| `pg` | 8.23.1 | — | The Postgres driver under Drizzle. |
| `better-auth` | 1.7.30 | `/better-auth/better-auth` | Context7's docs stop at 1.6; check the 1.7 changelog for anything new, or read `node_modules/better-auth/dist`. Its CLI is the `auth` package at the same version, run by `pnpm auth:generate` (not installed). |
| `zod` | 4.6.7 | `/colinhacks/zod` | Zod 4: `import * as z from 'zod'`, `z.url()`, `z.looseObject()`. |
| `@t3-oss/env-nextjs` | 0.13.11 | `/t3-oss/t3-env` | `src/config/env.ts`. |
| `next-safe-action` | 8.7.4 | `/next-safe-action/next-safe-action` | Server actions in `src/actions/`. |
| `react-hook-form` | 7.93.0 | `/react-hook-form/documentation` | |
| `@hookform/resolvers` | 7.0.12 | `/react-hook-form/resolvers` | 7.x. |
| `@next-safe-action/adapter-react-hook-form` | 2.1.0 | `/next-safe-action/next-safe-action` | |
| `lexical`, `@lexical/*` | 0.54.0 | `/meta/lexical` | All Lexical packages on the same version. Extensions (`LexicalExtensionComposer`) as the docs show today (#169). |
| `sharp` | 0.35.6 | `/lovell/sharp` | One WebP per image (#168). |
| `resend` | 6.42.0 | `/websites/resend` | Only the login code email. |
| `motion` | 14.14.0 | `/motiondivision/motion` | Stays on 14.x until 15 is a few weeks old. |
| `next-themes` | 0.4.6 | — | Admin dark mode, as the shadcn docs set it up. |
| `@hugeicons/react`, `@hugeicons/core-free-icons` | 1.1.10, 4.4.0 | — | The only icons. |
| `tailwindcss`, `@tailwindcss/postcss` | 4.3.5 | `/tailwindlabs/tailwindcss.com` | Tailwind 4: theme variables in CSS. |
| `vitest` | 5.1.2 | `/vitest-dev/vitest` | Vitest 5. |
| `@playwright/test` | 1.65.2 | `/microsoft/playwright` | |
| `typescript` | 5.7.3 | — | |
| `tsx` | 4.23.15 | — | Runs `pnpm seed` and loads TypeScript for Playwright. |
| `vite-tsconfig-paths` | 6.1.1 | — | The `@/` paths in Vitest. |
| `dotenv`, `cross-env` | 16.4.7, 7.0.3 | — | Load `.env` and set variables for the scripts, the seed and the tests (dev only). |
| `eslint`, `eslint-config-next` | 9.39.5, 16.5.1 | — | `pnpm lint`; Next.js's own rules, plus the agreed stack's (#190, tested in `eslint.config.test.ts`). |
| `eslint-plugin-react-you-might-not-need-an-effect` | 1.4.0 | — | Needless effects, every rule an error (#190). Its rules follow react.dev's "You Might Not Need an Effect". |
| `prettier` | 3.10.1 | — | Formatting, checked by `scripts/checks.sh`. |
| `@types/node`, `@types/pg`, `@types/react`, `@types/react-dom` | 24.19.2, 8.23.1, 19.3.3, 19.2.3 | — | Types only. |

React Bits Pro pieces come through its MCP (`mcp__react-bits-pro__*`), not Context7.
