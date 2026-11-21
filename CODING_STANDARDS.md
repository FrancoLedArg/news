# Coding standards

How code in this repo is written. `factory/checks.sh` enforces types, lint, Prettier formatting, generated files, migrations, tests and the build; this file covers what it can't. `GLOSSARY.md` and `docs/adr/` win over anything here.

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
