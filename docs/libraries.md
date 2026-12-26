# Libraries

Each package is pinned to an exact version in `package.json`. The versions below are the latest stable ones when the rewrite started (2026-12-13), development tools included, except Drizzle, on a 1.0 release candidate since 2026-12-21. Look things up in Context7 with the ID below, and say which version you read. When Context7 has a version-specific ID for the pinned version, use that one.

| Package                                                        | Version                         | Context7 ID                                 |
| -------------------------------------------------------------- | ------------------------------- | ------------------------------------------- |
| `next`                                                         | 16.5.1                          | `/vercel/next.js`                           |
| `react`, `react-dom`                                           | 19.3.1                          | `/reactjs/react.dev`                        |
| `drizzle-orm`                                                  | 1.0.0-rc.6                      | `/drizzle-team/drizzle-orm-docs`            |
| `drizzle-kit`                                                  | 1.0.0-rc.6                      | `/drizzle-team/drizzle-orm-docs`            |
| `pg`                                                           | 8.23.1                          | —                                           |
| `better-auth`                                                  | 1.7.30                          | `/better-auth/better-auth`                  |
| `@better-auth/drizzle-adapter`                                 | 1.7.30                          | `/better-auth/better-auth`                  |
| `zod`                                                          | 4.6.7                           | `/colinhacks/zod`                           |
| `@t3-oss/env-nextjs`                                           | 0.13.11                         | `/t3-oss/t3-env`                            |
| `next-safe-action`                                             | 8.7.4                           | `/next-safe-action/next-safe-action`        |
| `react-hook-form`                                              | 7.93.0                          | `/react-hook-form/documentation`            |
| `@hookform/resolvers`                                          | 7.0.15                          | `/react-hook-form/resolvers`                |
| `@next-safe-action/adapter-react-hook-form`                    | 2.1.0                           | `/next-safe-action/next-safe-action`        |
| `@next-safe-action/adapter-better-auth`                        | 0.1.7                           | `/next-safe-action/next-safe-action`        |
| `lexical`, `@lexical/*`                                        | 0.54.0                          | `/meta/lexical`                             |
| `sharp`                                                        | 0.35.6                          | `/lovell/sharp`                             |
| `resend`                                                       | 6.44.0                          | `/websites/resend`                          |
| `motion`                                                       | 15.0.2                          | `/motiondivision/motion`                    |
| `next-themes`                                                  | 0.4.6                           | —                                           |
| `nuqs`                                                         | 2.10.3                          | `/47ng/nuqs`                                |
| `use-debounce`                                                 | 10.1.1                          | `/xnimorz/use-debounce`                     |
| `shadcn` (CLI)                                                 | 4.24.1                          | `/websites/ui_shadcn`                       |
| `@base-ui/react`                                               | 1.9.0                           | `/mui/base-ui`                              |
| `input-otp`                                                    | 1.5.0                           | —                                           |
| `class-variance-authority`, `cn`, `tw-animate-css`             | 0.7.1, 0.5.2, 1.4.0             | —                                           |
| `@hugeicons/react`, `@hugeicons/core-free-icons`               | 1.1.11, 4.5.0                   | —                                           |
| `tailwindcss`, `@tailwindcss/turbopack`                        | 4.3.5                           | `/tailwindlabs/tailwindcss.com`             |
| `vitest`                                                       | 5.1.2                           | `/vitest-dev/vitest`                        |
| `@playwright/test`                                             | 1.66.0                          | `/microsoft/playwright`                     |
| `typescript`                                                   | 6.0.3                           | —                                           |
| `tsx`                                                          | 4.23.16                         | —                                           |
| `vite-tsconfig-paths`                                          | 6.1.1                           | —                                           |
| `dotenv`, `cross-env`                                          | 18.0.10, 10.1.0                 | —                                           |
| `eslint`, `eslint-config-next`                                 | 9.39.5, 16.5.1                  | —                                           |
| `eslint-plugin-react-you-might-not-need-an-effect`             | 1.4.0                           | —                                           |
| `@eslint-community/eslint-plugin-eslint-comments`              | 4.8.1                           | —                                           |
| `prettier`                                                     | 3.10.2                          | `/websites/prettier_io`                     |
| `prettier-plugin-tailwindcss`                                  | 0.8.1                           | `/tailwindlabs/prettier-plugin-tailwindcss` |
| `@types/node`, `@types/pg`, `@types/react`, `@types/react-dom` | 24.19.5, 8.23.1, 19.3.3, 19.3.0 | —                                           |

- `next`: Read `node_modules/next/dist/docs/` first: it ships with the package and matches the installed version.
- `drizzle-orm`: A release candidate of 1.0. Some docs pages still show 0.x: use `defineRelations()`, not `relations()`; `snakeCase.table()`, not the `casing` option; `drizzle({ relations })`, not `drizzle({ schema })`. `docs/research/drizzle-queries.md` names the page for each kind of query. Import from `drizzle-orm/node-postgres`.
- `drizzle-kit`: Always the same version as `drizzle-orm`. `generate` (`pnpm db:generate`) and `migrate` (`pnpm db:migrate`). Never `push`.
- `pg`: The Postgres driver under Drizzle.
- `better-auth`: Start from the docs page in Context7; read `node_modules/better-auth/dist` only to confirm a signature. Its CLI is the `auth` package at the same version, run by `pnpm auth:generate` (not installed). Its `testUtils` captures codes as stored, so tests decrypt them (`tests/helpers/testAuth.ts`). Its IDs come back as strings of a number ("Numeric IDs" in its docs): turn them into numbers with `Number()` where they meet Drizzle.
- `@better-auth/drizzle-adapter`: The same version as `better-auth`. Its `relations-v2` import is the adapter for Drizzle 1.0, and what makes `pnpm auth:generate` write `defineRelationsPart`.
- `zod`: Zod 4: `import * as z from 'zod'`, `z.url()`, `z.looseObject()`.
- `@t3-oss/env-nextjs`: `src/env.ts`, imported in `next.config.ts`.
- `next-safe-action`: Server actions in `src/actions/`.
- `react-hook-form`: The `react-hook-form` skill (ours): each case's docs page and an index of every page.
- `@hookform/resolvers`: 7.x.
- `@next-safe-action/adapter-better-auth`: The Better Auth middleware of `authActionClient` and `adminActionClient`, as the `safe-action-better-auth` skill shows (#238).
- `lexical`, `@lexical/*`: All Lexical packages on the same version. Extensions, as the docs show today (#169). The editor is built by us and given to `LexicalExtensionEditorComposer` ("Managing the editor yourself" in `extensions/react`): `LexicalExtensionComposer` disposes it each time Next hides the page.
- `next-themes`: Set up as the shadcn docs show.
- `nuqs`: The admin lists' search, filters, order and pages in the URL. The `nuqs` skill maps each case to its docs page. Under 2.9.2, quick changes with a slow server could leave a control stuck on an old value (nuqs issue 1498).
- `use-debounce`: `useDebouncedCallback` for the posts' autosave (#255). A param in the URL is debounced by nuqs.
- `shadcn` (CLI): Admin design system and the site's controls, on Base UI. Components are copied into the repo; the official `shadcn` skill is installed. Its MCP server exists (`npx shadcn@latest mcp init --client claude`), not installed.
- `@base-ui/react`: The accessible base under shadcn's components (formerly `@base-ui-components/react`).
- `input-otp`: Under shadcn's Input OTP, the six boxes of the login code (#227).
- `class-variance-authority`, `cn`, `tw-animate-css`: Installed by `shadcn init`: the components' variants, `cn()` (shadcn's own replacement for clsx and tailwind-merge) and the open and close animations. The `shadcn` package also stays as a development dependency, for its `shadcn/tailwind.css`.
- `@hugeicons/react`, `@hugeicons/core-free-icons`: The only icons.
- `tailwindcss`, `@tailwindcss/turbopack`: Tailwind 4: theme variables in CSS. Connected through Turbopack's loader in `next.config.ts`, as Next's CSS guide shows.
- `vitest`: Vitest 5.
- `typescript`: TypeScript 7 waits until `typescript-eslint` supports it (Next's ESLint docs, "With TypeScript 7"). `strict` and `noUncheckedIndexedAccess`.
- `tsx`: Runs `pnpm seed` and `pnpm db:migrate`.
- `vite-tsconfig-paths`: The `@/` paths in Vitest.
- `dotenv`, `cross-env`: Load `.env` and set variables for the scripts, the seed and the tests (dev only).
- `eslint`, `eslint-config-next`: Next.js's own rules. ESLint 10 waits until the plugins inside `eslint-config-next` support it.
- `eslint-plugin-react-you-might-not-need-an-effect`: Its strict config: effects that copy a value or sync state.
- `@eslint-community/eslint-plugin-eslint-comments`: `require-description` and `no-unlimited-disable`: every skipped rule is named, with a reason.
- `prettier`: Its default options.
- `prettier-plugin-tailwindcss`: Orders Tailwind classes, also inside `cn()`. The admin's theme file is the default `tailwindStylesheet` (shared components use it); the site's files name their own through Prettier `overrides`.
- `@types/node`, `@types/pg`, `@types/react`, `@types/react-dom`: Types only.

React Bits Pro components come through its MCP (`mcp__react-bits-pro__*`), not Context7, and are installed with the shadcn CLI into `src/components/react-bits/`.

## Why Drizzle is a release candidate

Every other package is a stable version. Drizzle is on 1.0's release candidate since 2026-12-21 (#263) because its new relational queries read related rows and filter them with plain objects, and because every ticket that adds queries makes the move from 0.45 bigger. The risk is that a release candidate can still change what it breaks, so both packages stay pinned to the same exact one, and moving to a newer one is a ticket of its own.

Move to the stable 1.0 when npm's `latest` tag reaches it (`npm view drizzle-orm dist-tags`): read its release notes since the pinned version, run `pnpm check`, and delete this section.
