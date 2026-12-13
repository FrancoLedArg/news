# Libraries

Each package is pinned to an exact version in `package.json`. The versions below are the latest stable ones when the rewrite started (2026-12-13), development tools included. Look things up in Context7 with the ID below, and say which version you read. When Context7 has a version-specific ID for the pinned version, use that one.

| Package | Version | Context7 ID | Notes |
| --- | --- | --- | --- |
| `next` | 16.5.1 | `/vercel/next.js` | Read `node_modules/next/dist/docs/` first: it ships with the package and matches the installed version. |
| `react`, `react-dom` | 19.3.1 | `/reactjs/react.dev` | |
| `drizzle-orm` | 0.45.4 | `/drizzle-team/drizzle-orm-docs` | Stable 0.45. The docs mix in 1.0-rc pages: use `relations()`, not `defineRelations()`, the `casing: 'snake_case'` option, not `snakeCase.table`, and `drizzle-orm/node-postgres`. |
| `drizzle-kit` | 0.31.11 | `/drizzle-team/drizzle-orm-docs` | `generate` (`pnpm db:generate`) and `migrate` (`pnpm db:migrate`). Never `push`. |
| `pg` | 8.23.1 | — | The Postgres driver under Drizzle. |
| `better-auth` | 1.7.30 | `/better-auth/better-auth` | Context7's docs stop at 1.6; check the 1.7 changelog for anything new, or read `node_modules/better-auth/dist`. Its CLI is the `auth` package at the same version, run by `pnpm auth:generate` (not installed). |
| `zod` | 4.6.7 | `/colinhacks/zod` | Zod 4: `import * as z from 'zod'`, `z.url()`, `z.looseObject()`. |
| `@t3-oss/env-nextjs` | 0.13.11 | `/t3-oss/t3-env` | `src/env.ts`, imported in `next.config.ts`. |
| `next-safe-action` | 8.7.4 | `/next-safe-action/next-safe-action` | Server actions in `src/actions/`. |
| `react-hook-form` | 7.93.0 | `/react-hook-form/documentation` | No agent skill: look up the exact case in Context7. |
| `@hookform/resolvers` | 7.0.15 | `/react-hook-form/resolvers` | 7.x. |
| `@next-safe-action/adapter-react-hook-form` | 2.1.0 | `/next-safe-action/next-safe-action` | |
| `lexical`, `@lexical/*` | 0.54.0 | `/meta/lexical` | All Lexical packages on the same version. Extensions (`LexicalExtensionComposer`) as the docs show today (#169). |
| `sharp` | 0.35.6 | `/lovell/sharp` | |
| `resend` | 6.44.0 | `/websites/resend` | |
| `motion` | 15.0.2 | `/motiondivision/motion` | |
| `next-themes` | 0.4.6 | — | Set up as the shadcn docs show. |
| `shadcn` (CLI) | 4.24.1 | `/websites/ui_shadcn` | Admin design system and the site's controls, on Base UI. Components are copied into the repo; the official `shadcn` skill is installed. Its MCP server exists (`npx shadcn@latest mcp init --client claude`), not installed. |
| `@base-ui/react` | 1.9.0 | `/mui/base-ui` | The accessible base under shadcn's components (formerly `@base-ui-components/react`). |
| `@hugeicons/react`, `@hugeicons/core-free-icons` | 1.1.11, 4.5.0 | — | The only icons. |
| `tailwindcss`, `@tailwindcss/postcss` | 4.3.5 | `/tailwindlabs/tailwindcss.com` | Tailwind 4: theme variables in CSS. |
| `vitest` | 5.1.2 | `/vitest-dev/vitest` | Vitest 5. |
| `@playwright/test` | 1.66.0 | `/microsoft/playwright` | |
| `typescript` | 6.0.3 | — | TypeScript 7 waits until `typescript-eslint` supports it (Next's ESLint docs, "With TypeScript 7"). `strict` and `noUncheckedIndexedAccess`. |
| `tsx` | 4.23.16 | — | Runs `pnpm seed` and loads TypeScript for Playwright. |
| `vite-tsconfig-paths` | 6.1.1 | — | The `@/` paths in Vitest. |
| `dotenv`, `cross-env` | 18.0.10, 10.1.0 | — | Load `.env` and set variables for the scripts, the seed and the tests (dev only). |
| `eslint`, `eslint-config-next` | 9.39.5, 16.5.1 | — | Next.js's own rules. ESLint 10 waits until the plugins inside `eslint-config-next` support it. |
| `eslint-plugin-react-you-might-not-need-an-effect` | 1.4.0 | — | Its strict config: effects that copy a value or sync state. |
| `@eslint-community/eslint-plugin-eslint-comments` | 4.8.1 | — | `require-description` and `no-unlimited-disable`: every skipped rule is named, with a reason. |
| `prettier` | 3.10.2 | `/websites/prettier_io` | Its default options. |
| `prettier-plugin-tailwindcss` | 0.8.1 | `/tailwindlabs/prettier-plugin-tailwindcss` | Orders Tailwind classes, also inside `cn()`. Each side's files name their own theme file as `tailwindStylesheet`, through Prettier `overrides`. |
| `@types/node`, `@types/pg`, `@types/react`, `@types/react-dom` | 24.19.5, 8.23.1, 19.3.3, 19.2.3 | — | Types only. |

React Bits Pro components come through its MCP (`mcp__react-bits-pro__*`), not Context7, and are installed with the shadcn CLI into `src/components/react-bits-pro/`.
