# Leave Payload: Next.js with Drizzle, Better Auth and Lexical, self-hosted

Supersedes ADR 0001, 0004 and 0008. We take Payload out (#164) and build the admin ourselves in the same Next.js app (#165). The pieces: Next.js 16 with server actions (next-safe-action), PostgreSQL through Drizzle and drizzle-kit, Better Auth for the staff login (ticket 2, #174), Lexical for the post editor (#169), sharp for images (#168), zod for every check, and t3-env for settings. Nothing was live and there was no data to keep, so Payload went in the first build ticket, with its migrations.

Payload gave us the admin, the login, uploads and the editor, but every admin screen we wanted (look A, the ads map, the post form "como la nota") fought its admin UI, and a v3 → v4 upgrade was coming. Owning the code is more work up front and less work after.

The hosting part of ADR 0001 still holds: one Docker Compose setup (the app, PostgreSQL, Caddy and the cron timer) on one DonWeb VPS behind Cloudflare, images on the VPS disk, built on GitHub Actions, backups by DonWeb, errors to Sentry.

## The rules that come with it

- **We own the schema** (replaces ADR 0004): `src/lib/db/schema.ts` holds every table, Better Auth's included. `pnpm db:generate` writes a SQL migration in `src/lib/db/migrations/`, committed with the change; the app applies new ones when it starts (`migrate()` from `src/instrumentation.ts`). No `push`. `scripts/checks.sh` fails when the schema changed without a migration.
- **Number IDs, `snake_case` in the database, `created_at`/`updated_at` on every table.** The database enforces required columns, unique values and foreign keys; every other rule lives in `src/utils/db/`.
- **One place reads and writes the database:** `src/utils/db/<thing>.ts`. Pages, actions, the timer, the seed and tests call those functions. Every write calls `refreshSite()` after it, except draft saves (#166) and reader counts, which the 30-minute timer picks up (ADR 0013).
- **Pinned versions** (replaces ADR 0008): each package on an exact version, updated only on purpose with the tests. `docs/libraries.md` lists them with their Context7 IDs.

## Considered Options

- **Stay on Payload 3 and upgrade to 4 later**: keeps the free admin, but each look-A screen was a custom component inside Payload's admin, and the upgrade would redo many of them.
- **Prisma instead of Drizzle**: a heavier client and its own schema language; Drizzle's schema is TypeScript and its SQL is close to what runs.
- **A separate admin app**: two deploys and shared code across packages; ADR 0007 already chose one app.

## Consequences

- The admin is a login and an empty page until the admin tickets (#174–#183) land. Nothing is live, so that is fine.
- Login, uploads, the editor, autosave and the admin screens are our code and our tests now.
- Old Payload tests were deleted; each ticket writes tests for what it builds (unit and database tests next to their file, browser tests in `tests/e2e/`).
