# Coding standards

How code in this repo is written. `scripts/checks.sh` enforces types, lint, Prettier formatting, generated files, migrations, tests and the build; this file covers what it can't. `GLOSSARY.md` and `docs/adr/` win over anything here.

## Building a ticket

- Read the ticket, its parent spec, `GLOSSARY.md` and the ADRs it touches. Start every shell with `fnm use`.
- Work test first with the `tdd` skill: a failing test for each acceptance criterion, then the code.
- A ticket that touches several parts goes in this order: platform (packages, config, Docker), then data (collections, hooks, access), then public pages.
- Public pages also need no browser console errors and a layout that works at phone width (390px).
- Before saving work: `scripts/checks.sh` is green, and `/code-review` passes against the ticket. Changes to logins, stored data, user input, dependencies or secrets also get `/security-review`.
- Before calling a ticket done, check each acceptance criterion in the running app the way the user will (`docs/running-the-app.md`). On an empty database, create the first staff account at `/admin`.
- Commit messages say what changed for readers or staff.

## Where things go

- Public site: `src/app/(frontend)/`. Admin: `src/app/(payload)/` is Payload's own; don't edit it beyond `custom.scss`.
- One file per collection in `src/collections/`, exporting a constant named after its glossary term (`Staff`), registered in `src/payload.config.ts`.
- Shared React components: `src/components/`.
- Server code reads and writes data through Payload's Local API (`getPayload({ config })`), never through the app's own REST or GraphQL API (ADR 0007). Raw SQL only through `payload.db.drizzle` (ADR 0004).

## Names and language

- Code uses the glossary's terms and avoids its "Avoid" words: `staff`, not `users` or `admin`.
- Code, comments and test names are in English. Everything a reader or staff member reads on screen is in Spanish, and pages are `lang="es"`.

## Pages and styling

- Style with Tailwind classes in the JSX. `src/app/(frontend)/styles.css` only imports Tailwind and holds theme tokens.
- Public pages must stay cacheable (ADR 0003): no cookies, headers or per-reader data on the server. Anything per reader runs in the browser.

## Schema

- Any change to collections or fields ships with its migration (`pnpm payload migrate:create <name>`), regenerated `src/payload-types.ts` and import map, in the same commit.

## Tests

- `tests/e2e/*.e2e.spec.ts` (Playwright): every acceptance criterion a person checks in the browser gets a test. Use relative URLs and find elements by role or visible text.
- `tests/int/*.int.spec.ts` (Vitest): collection rules, hooks and access, through the Local API against the real database. No mocks of Payload or the database.
- Tests create their own data with unique emails or slugs and delete it afterwards. Shared setup goes in `tests/helpers/`.

## Secrets and dependencies

- Secrets come from `process.env`. A new one gets a placeholder in `.env.example` and a note in the PR so the user adds it to `~/.config/news/.env`. Never log or print a secret.
- Dependencies are pinned to exact versions, and all `@payloadcms/*` packages move together with `payload`. Add a package only when it saves real work over a few lines of code.
