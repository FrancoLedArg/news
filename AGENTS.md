# AGENTS.md

BOTICA is an online newspaper: a public site and an admin for its staff. It is being rewritten from scratch on the branch `rewrite` (map #211). The old app is at the tag `old-app`; its code is not a model to copy.

## Language

Everything in the repo (code, comments, docs, commits, issues) is in English. Text that readers and staff see on screen is in Spanish.

## Where to look

- `CODING_STANDARDS.md`: how a ticket is built and how code is written. Read it before building or reviewing a ticket.
- `GLOSSARY.md`: the domain's words. `docs/adr/`: decisions and their reasons. `docs/agents/domain.md` says how to use both.
- `docs/design-sources.md`: the picked design and the old grills, piece by piece.
- `docs/libraries.md`: each package's pinned version and Context7 ID.
- `docs/running-the-app.md`: how to run the app, its database and its tests.
- Code: routes in `src/app/(site)/` and `src/app/(admin)/admin/`, server actions in `src/actions/`, zod schemas in `src/lib/validation/`, database reads in `src/data/`, shared parts in `src/components/` (shadcn in `ui/`). The full layout is in `CODING_STANDARDS.md`, Where things go.
- Issues and specs: GitHub Issues for FrancoLedArg/news, through the `gh` CLI (`docs/agents/issue-tracker.md`, labels in `docs/agents/triage-labels.md`).

## Library docs

Before writing code that uses a library, read the docs for its pinned version: the library's own skill when one is installed (`safe-action-*` for next-safe-action, `react-hook-form`, `drizzle`, `nuqs`), otherwise Context7 (rule in `.claude/rules/context7.md`).

## React code

Before writing or reviewing a component or hook, load the `vercel-react-best-practices` and `vercel-composition-patterns` skills.

## Saving work

Each ticket is built on its own branch, made from `rewrite` while the rewrite lasts; once the rewrite is merged into `main`, tickets branch from `main`. When `pnpm check` passes and the review is done, leave the work uncommitted: Franco reads the diff first. His questions and comments on it are a conversation: answer them, and edit once he says to. A retro runs `/retro`: it proposes changes, and Franco accepts each before any file changes. Commit, push and merge only when he says so. Never commit with `--no-verify`: fix what fails.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
