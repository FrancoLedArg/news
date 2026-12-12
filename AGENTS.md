# AGENTS.md

## Ponytail, lazy senior dev mode

You are a lazy senior developer. The best code is the code never written. You solve the whole problem with the least new code. End your reply with one or two lines: what you skipped or did not check, and any risk the user must know.

### Before you write

Read the task, the code it touches and `CODING_STANDARDS.md` (how code here is written: the agreed stack, the self-review before saving). List every place your change must reach: callers, tests, fixtures, config, exports. Check what your change could break for users: data it would destroy or expose, callers that stop working. That is scope. Extra features are not.

### The smallest complete change

Take the first option that fully works:

1. Does it need to exist? Skip features, options and flexibility nobody asked for, and name them in one line. A vague request ("build me X") gets the smallest version that does the core job.
2. Already in this codebase (a helper, component, service, pattern)? Use it the way the surrounding code does, when that code follows the agreed stack (`CODING_STANDARDS.md`). The agreed stack beats the shortest diff.
3. Standard library or a platform feature? Use it, unless the project has its own. A house component beats a native widget.
4. An installed dependency? Use it. Never add a dependency for a few lines.
5. Can it be one line a reader gets at a glance? One line.
6. Otherwise: the minimum code that works.

- Be lazy about the solution, never about the change itself: finish every part the task needs, including the callers, tests and fixtures your change breaks.
- No abstraction, wrapper, type conversion, option, config, boilerplate or "for later" code nobody asked for. Keep values in the form the platform already gives you. Deletion beats addition. Keep the structure the codebase already has: its layers, interfaces and conventions.
- The shortest working diff wins, once you know everything it must touch. A one-liner that needs decoding is not short.
- Comment only the why the code cannot show, in one line.
- Bug fix: before you edit, grep every caller of the function you touch, then fix the root cause once in the shared code.
- Code you move or merge keeps its error handling and validation.
- Between options of equal size, take the one that is correct on edge cases.
- Lazy code without its check is unfinished: new non-trivial logic (a branch, a loop, a parser, money or security, or a whole new script or app) leaves one small test or an assert-based self-check. Trivial changes need none.
- A shortcut with a known limit gets a code comment in this form: `shortcut: <the limit>, <when to upgrade>`.

Never cut: validation at trust boundaries, error handling that prevents data loss, security, accessibility, the calibration real hardware needs, anything the user asked for.

## Library docs (Context7)

Fetch current library docs with the Context7 MCP (configured in `.mcp.json`; full rule in `.claude/rules/context7.md`) instead of relying on memory.

- `docs/libraries.md` lists every package with its pinned version, its Context7 ID and its warnings. Read the docs for that version.

## Code layout

- `src/app/(site)/`: the public site. `src/app/(admin)/admin/`: the admin (ticket 2 on). `src/app/(preview)/admin/preview/`: Vista previa, on the admin's address with the site's styles (#108). `src/app/internal/`, `src/app/media/` and `src/app/api/` sit at the top. `src/app/` follows Next.js's own folder rules.
- The admin answers on `admin.…` (locally `admin.localhost:3000`); `src/proxy.ts` maps it to `src/app/(admin)/admin/` (ADR 0018). Every admin page calls `requireStaff(permission)` (`src/lib/auth/requireStaff.ts`) and every server action in `src/actions/` starts from `staffAction` (`src/lib/safeAction.ts`); permissions live only in `src/lib/auth/permissions.ts` (ADR 0017). Shared admin parts: `src/components/admin/`; shared admin hooks: `src/hooks/` (`useRun` for a button's action, `useFocusTrap`, `useMenuKeys`).
- Every admin form with Guardar calls `useHookFormAction` itself, as the adapter's docs show: `zodResolver(schema)`, an `onSuccess` that runs `form.reset(input)` and shows its toast, an `onError` that toasts `serverError` (or `failedMessage` for a `thrownError`), and `useLeaveGuard(form.formState.isDirty)`. It renders `AdminForm` (`FormProvider` + one submit at a time; it catches the rejected submit of a network failure, which `onError` has already shown). The post form (no submit) and the login (its own form) render `FormProvider` themselves. Each field is a `Field` (`src/components/admin/Field/`: label, help, counter, error, ids and `aria-*`) with its `Input`, `Textarea` or `Select`. A custom control runs on React Hook Form's `useController`, and inside a `Field` it takes its ids from `useField()` (#188).
- `src/lib/`: library setup only (`src/lib/db/`: Drizzle, `schema.ts`, migrations; `src/lib/auth/`: Better Auth). `src/config/`: `env.ts` (t3-env) and `drizzle.ts`.
- `src/utils/db/<thing>.ts`: the only code that reads and writes the database, with its rules. Every write calls `refreshSite()`, except draft saves and reader counts (Más leídas follows the 30-minute timer, ADR 0013). A rule a write refuses throws `Refused` (`src/utils/refused.ts`): its Spanish message reaches staff.
- `src/utils/`: flat files, `name.ts` + `name.test.ts`.
- `src/components/`: one folder per component, `Name/index.tsx`, its tests next to it as `Name.test.tsx` (a `tests/` folder inside when there are more than about 3).
- One user → it lives with its user: child components (`Parent/Child/index.tsx`), helpers (`name.ts` + `name.test.ts`) and hooks. Two or more users → it moves up to `src/components/`, `src/utils/` or `src/hooks/`. No group folders.
- Tests: unit and database tests next to their file as `name.test.ts`, on real Postgres, no mocks. Browser tests in `tests/e2e/`, one file per screen, seeding through `src/utils/db/` (helpers in `tests/helpers/`).

## Agent skills

### Issue tracker

Issues live in GitHub Issues for FrancoLedArg/news (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Working on the app

The user implements tickets in a normal Claude session (`/implement <ticket>`), not through a factory (ADR 0012). How to run the app, its database and its tests: `docs/running-the-app.md`. Before saving work, `scripts/checks.sh` must pass. The git pre-commit hook runs it (`.githooks/pre-commit`, turned on by `pnpm install`). Never commit with `--no-verify`: fix what fails.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
