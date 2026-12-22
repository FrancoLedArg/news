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
- Code: routes in `src/app/(site)/` and `src/app/(admin)/admin/`, server actions in `src/actions/`, route handlers in `src/app/api/`, zod schemas in `src/lib/validation/`, database reads in `src/data/`, shared parts in `src/components/` (shadcn in `ui/`). The full layout is in `CODING_STANDARDS.md`, Where things go.
- Issues and specs: GitHub Issues for FrancoLedArg/news, through the `gh` CLI (`docs/agents/issue-tracker.md`, labels in `docs/agents/triage-labels.md`).

## Library docs

Before writing code or proposing a solution, ask: **is there a documented way?** Search the docs of the tools in the stack for that goal and use the documented way whenever one exists. Read the docs for the pinned version: the library's own skill when one is installed (`safe-action-*` for next-safe-action, `react-hook-form`, `drizzle`, `nuqs`), otherwise Context7 (rule in `.claude/rules/context7.md`).

## React code

Before writing or reviewing a component or hook, load the `vercel-react-best-practices` and `vercel-composition-patterns` skills.

## Saving work

A spec is built in one `/implement-spec` run, and Franco tries the feature on screen instead of reading its diffs (ADR 0027):

- Each ticket has its own branch and worktree (`docs/running-the-app.md`, Several copies at once). It is merged into the run's integration branch, made from `rewrite` while the rewrite lasts and from `main` after, once `pnpm check` passes and the reviews of `CODING_STANDARDS.md`, Building a ticket, are done for that ticket. After each merge `pnpm check` passes on the integration branch too.
- The run ends with a report: how to open the feature, what was not checked, every text the agents wrote themselves, and the issues left for Franco. The integration branch is merged into `rewrite` when he says so, after trying it.

In any other session, commit, push and merge only when Franco says so. His questions and comments are a conversation: answer them, and edit once he says to. A retro runs `/retro`: it proposes changes, and Franco accepts each before any file changes. Never commit with `--no-verify`: fix what fails.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
