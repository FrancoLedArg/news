# The factory

news is built by a software factory. The user brings ideas through the **front desk**, tests the finished app, and answers on GitHub through the front desk. **Runs** write, check and review all the code. Each run is one task on a fresh git worktree (a separate folder with its own copy of the code), started by `factory/run` on the user's Mac. A run's only memory of earlier runs is GitHub: tickets, PRs, comments and commits.

The factory only moves while the **orchestrator** runs (ADR 0006): the user starts `claude --agent orchestrator` in its own herdr tab. It asks `factory/run next` for the one next step, runs it, and repeats until nothing is left. It never asks the user anything: changes reach the user as **test tickets** on GitHub, and answers come back as comments on them. Closing the tab stops the factory; starting it again carries on from what GitHub and the busy markers say.

## Stations

| Station | Started by | Agent | Ends with |
|---|---|---|---|
| Build | a ticket labelled `ready-for-agent` with no open blockers, one at a time | `build-lead` → `<area>-builder` | A draft PR that closes the ticket, labelled `factory:review` |
| Review | `factory:review` | `review-lead` → `spec-reviewer`, `standards-reviewer`, `test-reviewer`, `security-reviewer` | Checks green and reviewers pass: `factory:qa`. Otherwise one findings comment and `factory:rework` |
| Rework | `factory:rework` | `build-lead` → `<area>-builder` | Blocking findings fixed and pushed, back to `factory:review` |
| QA | `factory:qa` | `qa`, against the PR's test copy | Pass: PR marked ready, `ready-for-acceptance`, test copy left running, a test ticket opened (or new steps put on its existing one). Fail: `factory:rework` |
| Acceptance | `ready-for-acceptance` | the user, on the test ticket (`ready-to-test`), through the front desk, which comments for them | "Looks good": merged, test copy stopped, ticket closed, `factory:retro`. "Problem: …": a comment and `factory:rework`, the ticket stays open without `ready-to-test` until the next QA pass |
| Retro | `factory:retro` on a merged PR | `retro` | A PR changing the factory itself, `ready-for-acceptance`, with a test ticket (no test copy) |

**Checks** (`factory/checks.sh`: install, typecheck, lint, formatting, generated files, migrations, unit tests, build, browser tests) run at the start of every Review, and `build-lead` runs them until green in Build and Rework.

**Up to date with `main`**: Review, QA and the test copy first merge the latest `main` into the PR. New commits after review send the PR back to `factory:review`. A conflict goes to `factory:rework` as a finding.

**Test copy**: one PR's version of the app, started by QA on port `4000 + PR number` with its own database `news_pr_<PR>`, at `http://localhost:<port>`. It keeps running while the user tests, and stops on accept or reject.

The `FACTORY_MAX_FAILS`th (default 3) failed check, review, QA or user test on one PR labels it `factory:stuck`, and the factory stops touching it until the user steps in through the front desk.

## Labels

- Tickets: `ready-for-agent` → `factory:building` → (PR opened). A spec issue carries `spec` and is never built.
- PRs: `factory:review` → `factory:qa` → `ready-for-acceptance` → merged with `factory:retro` until the retro ran. `factory:rework` and `factory:stuck` on failure.
- Test tickets: an issue titled `Test: <PR title>`, assigned to the user, labelled `ready-to-test` and nothing else (never `ready-for-agent` or `area:*`). It opens with `## In plain words`, a short summary the user can follow without help (what changed, why, what they are deciding; written by QA, or by the retro for a factory change), then the test copy link (none for a retro PR), the numbered steps, and "Tell the front desk "looks good" or "problem: …"". Under `## Technical details (you can skip this)` come what was built (the ticket's "What to build", or the retro's technical summary), `Change: #<pr>` and `Ticket: #<n>`. QA's pass comment and the retro PR body keep the plain summary first, so `ticket <pr>` can rebuild it; with none (older PRs) the ticket's title stands in. Hidden markers link it both ways: `<!-- factory:test-for <pr> -->` in its body and `<!-- factory:test-ticket <t> -->` in a comment on the PR. `ready-to-test` leaves when the answer is acted on, or when the PR leaves `ready-for-acceptance`.
- `area:frontend`, `area:backend`, `area:platform` on a ticket pick the builders. One ticket can carry several. A ticket that changes the factory itself takes `area:platform`.

## Commands

Run from the repo root on the user's Mac. The orchestrator uses them; a person rarely needs to.

```
factory/run status              # what is where, test copies, running steps
factory/run next                # the one next step: "<command> <n>", "wait", "idle" or "done"
factory/run wait                # block until no step is running
factory/run build <issue>       # one Build run
factory/run review <pr>         # one Review run
factory/run rework <pr>         # one Rework run
factory/run qa <pr>             # one QA run; starts the test copy
factory/run test <pr>           # restart a test copy (after a crash, or when main moved)
factory/run ticket <pr>         # open the test ticket of a ready-for-acceptance PR that has none
factory/run answer <ticket>     # act on the user's answer on a test ticket
factory/run accept <pr>         # "looks good": merge, stop the test copy, queue the retro
factory/run reject <pr>         # "problem: …" on stdin: comment, stop the test copy, rework
factory/run retro <pr>          # one Retro run on a merged PR
factory/selftest.sh             # self-test for factory/run; run after changing it
```

`next` goes in this order: (1) answers, even while a step runs; (2) `wait` while a step runs; (3) for each `ready-for-acceptance` PR, `ticket` when it has no test ticket, else `test` when its copy is dead or behind `main` (app PRs only); (4) QA, review, rework, retro, then build; (5) `idle` while a PR is `ready-for-acceptance` or a `ready-to-test` ticket is open, otherwise `done`. So the line keeps building the next ticket while the user tests. Only one step runs at a time (`FACTORY_MAX_BUILDS=1`), so runs never share the checks database or port. `answer` (and the `accept` or `reject` it runs) runs at once, even while a step runs; it takes no lock of its own.

Worktrees, results and run logs (`stream-json`) live in `~/.factory/news/`: `runs/`, `logs/`, `locks/`, `test/`.

## Recovery

Every step is safe to start again. A **busy marker** (`locks/<n>`) holds the process id of the run that owns it. When that process is gone (the Mac slept, the tab closed), `next` clears the marker and its worktree, and the labels on GitHub say where to carry on: a ticket still `factory:building` is built again (or handed to review if its PR already exists), and a PR keeps its station label until its step finishes. A missing test copy is started again.

## Run contract

Every run's prompt names a **result file**. The agent's last act is writing that JSON file. `factory/run` reads it and does every GitHub write: push, PR, labels, comments, merge. Runs only read GitHub; `factory/claude-settings.json` blocks pushes, merges, GitHub edits and `factory/run` from inside a run.

| Agent | Result file |
|---|---|
| `build-lead` | `{"status": "done" \| "blocked", "summary": "markdown", "reason": "markdown, when blocked"}` |
| `review-lead` | `{"verdict": "pass" \| "fail", "report": "markdown"}` |
| `qa` | `{"verdict": "pass" \| "fail", "report": "markdown", "how_to_test": "markdown"}` |
| `retro` | `{"status": "done" \| "nothing", "summary": "markdown"}` |

Every comment `factory/run` posts carries the marker `<!-- factory -->`, because it writes as the user's own account. Failures also carry `<!-- factory:fail -->`, so the next Rework finds its findings and the fail count stays countable. A comment whose body contains `<!-- factory` is the factory's, never an answer.

An **answer** on a test ticket is a comment that: is on an open issue still labelled `ready-to-test`; comes after the factory's latest comment on it; is from the repo owner (`author_association` OWNER) without the marker; and starts with `looks good` or `problem:` (any case). The first one counts. Removing `ready-to-test` marks it handled, so restarting the orchestrator acts on an answer exactly once (a crash after the merge closes the ticket without merging again).

## Crew

| Agent | Model | Job |
|---|---|---|
| `front-desk` | Opus | Talks with the user; writes decisions and tickets; on go, labels `ready-for-agent`; records "looks good" and "problem: …" as comments on test tickets |
| `orchestrator` | Sonnet | Moves the line through `factory/run`; never asks the user anything |
| `build-lead` | Opus | Plans a ticket and hands parts to builders, in Build and Rework |
| `frontend-builder` | Sonnet | Public pages, components and styling, with browser tests |
| `backend-builder` | Sonnet | Collections, hooks, access and migrations, with unit tests |
| `platform-builder` | Sonnet | Dependencies, configuration, Docker, deploy, and factory changes a ticket asks for |
| `review-lead` | Sonnet | Runs the reviewers in parallel and merges their verdicts |
| `spec-reviewer`, `standards-reviewer`, `test-reviewer` | Sonnet | Ticket fit, coding standards, tests |
| `security-reviewer` | Opus | Logins, stored data, input, dependencies and secrets |
| `qa` | Sonnet | Tests the acceptance criteria in a real browser; writes the user's test steps |
| `retro` | Opus | Improves the factory after each merged PR |

## Running the app

One Next.js app with Payload inside (ADRs 0001, 0007, 0008). It needs Node 24 through fnm, pnpm, and Docker Desktop (on this Mac the CLI is in `~/.docker/bin`).

First time, from the repo root:

```
fnm use --install-if-missing          # Node version from .nvmrc
mkdir -p ~/.config/news
[ -e ~/.config/news/.env ] || sed -e "s/^PAYLOAD_SECRET=.*/PAYLOAD_SECRET=$(openssl rand -hex 32)/" \
  -e "s/change-me/$(openssl rand -hex 24)/g" .env.example > ~/.config/news/.env
chmod 600 ~/.config/news/.env
ln -s ~/.config/news/.env .env        # the app reads secrets through this link
pnpm install
pnpm exec playwright install chromium
```

Every time:

```
docker compose up -d --wait           # PostgreSQL on 127.0.0.1:5432
pnpm dev                              # the app on http://localhost:3000
```

- Home page: http://localhost:3000. Admin: http://localhost:3000/admin. On an empty database the admin asks you to create the first staff account.
- Secrets live only in `~/.config/news/.env` (`.env.example` lists them). `factory/run` copies that file into every run's worktree as `.env`. Never print, commit or post its values.
- One PostgreSQL server (Compose project `news`) is shared by every copy of the repo. Each copy uses its own database by setting `DATABASE_URL`, and Payload creates a missing database by itself: `news` for your own dev, `news_checks` for checks, `news_pr_<n>` for a test copy.
- Tests: `pnpm test:int` (Vitest, `tests/int/`, uses the database in `DATABASE_URL`) and `pnpm test:e2e` (Playwright, `tests/e2e/`, starts `pnpm dev` on `PORT`, default 3000). `factory/checks.sh` runs every gate on port 3100 with a fresh `news_checks`. Next.js allows one `pnpm dev` per folder, so stop yours before running checks or browser tests in the same folder.
- Schema: in dev, Payload updates the database to match the code. Any change to collections or fields also needs `pnpm payload migrate:create <name>`, committed in `src/migrations/` (ADR 0004). Checks fail when one is missing.
- After changing collections, run `pnpm generate:types` and `pnpm generate:importmap` and commit the results.
