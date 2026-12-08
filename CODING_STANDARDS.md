# Coding standards

How code in this repo is written. `scripts/checks.sh` enforces types, lint, Prettier formatting, migrations, tests and the build; this file covers what it can't. `GLOSSARY.md` and `docs/adr/` win over anything here.

## Building a ticket

- Read the ticket, its parent spec, `GLOSSARY.md` and the ADRs it touches. Start every shell with `fnm use`.
- Work test first with the `tdd` skill: a failing test for each acceptance criterion, then the code.
- A ticket that touches several parts goes in this order: platform (packages, config, Docker), then data (schema and `src/utils/db/`), then pages and actions.
- Public pages also need no browser console errors and a layout that works at phone width (390px).
- Before saving work: `scripts/checks.sh` is green, and `/code-review` passes against the ticket. Changes to logins, stored data, user input, dependencies or secrets also get `/security-review`.
- Before calling a ticket done, check each acceptance criterion in the running app the way the user will (`docs/running-the-app.md`).
- Commit messages say what changed for readers or staff.

## Where things go

- Folders: the "Code layout" section of `AGENTS.md`.
- Server code reads and writes data only through the functions in `src/utils/db/` (ADR 0015), never with its own queries. Server actions in `src/actions/` stay thin: check the login, parse with zod, call a function.

## Names and language

- Code uses the glossary's terms and avoids its "Avoid" words: `staff`, not `users` or `admin`.
- Code, comments and test names are in English. Everything a reader or staff member reads on screen is in Spanish, and pages are `lang="es"`.

## Pages and styling

- Style with Tailwind classes in the JSX. `src/app/(site)/styles.css` holds the site's theme tokens and a few custom utilities.
- Public pages must stay cacheable (ADR 0003): no cookies, headers or per-reader data on the server. Anything per reader runs in the browser.

## Schema

- Any change to `src/lib/db/schema.ts` ships with its migration (`pnpm db:generate`), in the same commit. Never `drizzle-kit push`.

## Tests

- `tests/e2e/*.e2e.spec.ts` (Playwright): every acceptance criterion a person checks in the browser gets a test. Use relative URLs and find elements by role or visible text.
- `src/**/name.test.ts` (Vitest), next to their file: pure logic, and the `src/utils/db/` rules against the real database (`DATABASE_URL`). No mocks of the database.
- Database tests start from an empty database (`emptyDatabase()` in `tests/helpers/db.ts`) and fill it through `src/utils/db/`. Browser tests seed the same way (`tests/helpers/seed.ts`), never by clicking or raw SQL.

## Secrets and dependencies

- Settings and secrets come from `env` (`src/config/env.ts`, checked with zod). A new one gets a check there, a placeholder in `.env.example` and a note in the PR so the user adds it to `~/.config/news/.env`. Never log or print a secret.
- Dependencies are pinned to exact versions. `docs/libraries.md` lists them; all `@lexical/*` packages move together with `lexical`. Add a package only when it saves real work over a few lines of code.
