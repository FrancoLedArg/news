# Running the app

One Next.js app with Drizzle and PostgreSQL (ADRs 0022, 0025). It needs Node 24 through fnm, pnpm, and Docker Desktop (on this Mac the CLI is in `~/.docker/bin`).

First time, from the repo root:

```
fnm use --install-if-missing          # Node version from .nvmrc
mkdir -p ~/.config/news
[ -e ~/.config/news/.env ] || sed -e "s/change-me/$(openssl rand -hex 24)/g" -e "s/new-secret/$(openssl rand -hex 32)/" .env.example > ~/.config/news/.env
chmod 600 ~/.config/news/.env
ln -s ~/.config/news/.env .env        # the app reads secrets through this link
pnpm install                          # also turns on the pre-commit hook
pnpm exec playwright install chromium
docker compose up -d --wait
pnpm db:migrate                       # creates the database and applies the migrations
```

Every time:

```
pnpm dev                              # starts PostgreSQL (127.0.0.1:5432), applies new migrations, then the app on http://localhost:3000
```

- "Failed to get session" on every admin page: PostgreSQL stopped while the app was running, usually because Docker Desktop closed. Open it and run `docker compose up -d --wait`; `pnpm dev` can stay on.
- Errors the dev overlay shows ("1 Issue"), from the browser or the build: ask the running dev server, `curl -s -X POST http://localhost:3000/_next/mcp -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_errors","arguments":{}}}'`. It reports errors from browser tabs open on it.
- Home page: http://localhost:3000. The admin: http://admin.localhost:3000 (ADR 0022; browsers send `*.localhost` to this computer). On the main address `/admin` and `/api/…` are a 404.
- Logging in to the admin: `pnpm seed` adds three staff, `admin@botica.test` (Administrador), `invitado@botica.test` and `invitada@botica.test` (Invitados), with categories and posts; or, on a database with no staff, set `FIRST_STAFF_EMAIL` in `.env` and log in with that address, which becomes the first staff member. Type the address at http://admin.localhost:3000/login: the login code is printed in the `pnpm dev` terminal ("Dev mail to …").
- Better Auth's tables (`src/lib/db/authSchema.ts`) are written by its CLI: after changing its config in `src/lib/auth/index.ts`, run `pnpm auth:generate`, then `pnpm db:generate`. Never edit that file by hand.
- `pnpm seed` fills an empty database with fake data. It refuses a database that already has data, and refuses to run with `NODE_ENV=production`. To start over: `docker compose exec postgres dropdb -U news --force news`, then `pnpm seed` (it creates the database again).
- Components: shadcn's go to `src/components/ui/` with `pnpm exec shadcn add <name>`, React Bits Pro's to `src/components/react-bits/` with the item its MCP gives (`install_command`), run the same way. React Bits Pro installs need `REACTBITS_LICENSE_KEY` in `.env`. When `shadcn add` asks to overwrite a component that is already restyled, such as `button.tsx`, run it as `yes n | pnpm exec shadcn add <name>` (`--yes` does not answer that question).
- Settings and secrets live only in `~/.config/news/.env` (`.env.example` lists them). `src/env.ts` checks them: a missing or malformed one stops `pnpm dev` and `pnpm build`. A worktree needs its own `.env` link to it. Never print, commit or post its values.
- Uploaded photos are files in `media/` in this folder, ignored by git; `MEDIA_DIR` in `.env` names another one. The tests write theirs in `tests/.media_test` and `tests/.media_e2e`, and remove them when they end.
- `pnpm images:clean` deletes the images older than 24 hours that no post or version uses, and old photo files with no row. It uses `DATABASE_URL` and `MEDIA_DIR` from `.env` and prints what it deleted. A media folder belongs to one database only: with two, the clean-up of one deletes the other's photos. It stops without deleting anything, with exit code 1, when the folder is missing, when none of the database's images is in it, or when the old photo files with no row outnumber the files that have one. On the server a cron runs it each night (set up at the launch). After restoring a backup, run it only once both the database and the folder are restored.
- One PostgreSQL server (Compose project `news`) is shared by every copy of the repo. Each copy uses its own database by setting `DATABASE_URL`, and `pnpm db:migrate`, `pnpm seed` and the tests create a missing database by themselves. With `NODE_ENV=production`, `pnpm db:migrate` refuses to create one: there a missing database means a wrong `DATABASE_URL`.
- Schema: change `src/lib/db/schema.ts` (and `src/lib/db/relations.ts` when tables are related), run `pnpm db:generate`, read the SQL in the new folder in `src/lib/db/migrations/`, then `pnpm db:migrate` (`pnpm dev` runs it too, each time it starts). Commit the whole folder and never rename it: the database remembers migrations by folder name. Never `drizzle-kit push`.
- Checks: `pnpm check` runs them all, cheapest first, and stops at the first failure: `pnpm typecheck` (route types, then TypeScript), `pnpm lint`, `pnpm format:check` (`pnpm format` writes the formatting), the migration check (`pnpm db:generate` must write nothing; if it writes, the check puts the migrations folder back and fails), `pnpm test:int`, `pnpm build` and `pnpm test:e2e`. It needs Docker and stops at once if `pnpm dev` is running in the same folder. It uses its own database, `news_checks`, rebuilt every run (the tests add `_test` and `_e2e` to it), and port 3100, never your dev data. Two copies of the repo running it at once take turns.
- The git pre-commit hook runs `pnpm check`; when every staged file is `.md`, it runs only `prettier --check` on them. `pnpm install` turns it on (`core.hooksPath` set to `.githooks`). Never skip it with `--no-verify`: fix what fails.
- Tests: `pnpm test:int` (Vitest, every `*.test.ts` in `src/`, `tests/` and `scripts/`) and `pnpm test:e2e` (Playwright, `tests/e2e/`, one file per screen). Playwright starts its own `pnpm dev` on `PORT`, default 3001, and runs the files in `tests/e2e/site/` on `localhost` and those in `tests/e2e/admin/` on `admin.localhost`. Each empties and migrates a test database of its own before it runs, never your dev data (Vitest also empties every table after each test file): the `.env` database's name plus `_test` for Vitest (`news_test`) and `_e2e` for Playwright (`news_e2e`). Next.js allows one `pnpm dev` per folder, so stop yours before running browser tests in the same folder.

## Several copies at once

Tickets built in parallel each need a worktree with its own database and port, or their tests empty each other's tables. In a new worktree:

```
ln -s ~/.config/news/.env .env
pnpm install --frozen-lockfile
export PORT=3111                      # another one for each worktree; 3000, 3001 and 3100 are taken
export DATABASE_URL="$(node --env-file=.env -e 'const url = new URL(process.env.DATABASE_URL); url.pathname = "/news_" + process.argv[1]; console.log(url.href)' "$PORT")"
```

- Both `export` lines go before every `pnpm test:int`, `pnpm test:e2e` or `pnpm dev`: a new shell forgets them. The tests make `news_3111_test` and `news_3111_e2e` by themselves.
- `pnpm check` needs neither: it sets its own database and port, and copies that run it at once take turns. A run takes about 5 minutes plus the wait, so start it in the background.
- When the ticket is merged, remove the worktree and its databases: `docker compose exec -T postgres dropdb -U news --if-exists news_3111_test`, and the same for `news_3111_e2e`.

## Before launch

Steps only a person can do, once, before the real site opens:

- **Resend:** make an account and add the newspaper's domain there. Resend shows the DNS records to add.
- **Cloudflare DNS:** add Resend's SPF and DKIM records, and a DMARC record (`_dmarc`, for example `v=DMARC1; p=none; rua=mailto:<an inbox you read>`). Wait until Resend says the domain is verified.
- **`~/.config/news/.env` on the server:** `RESEND_API_KEY` (from Resend), `EMAIL_FROM_ADDRESS` (an address on the verified domain) and `SITE_URL` (the real `https://` address). With the placeholder `RESEND_API_KEY`, production sends no login codes at all.
- **First staff account:** for a new, empty production database, set `FIRST_STAFF_EMAIL` once, start the app, log in, then remove the line.
- **Cloudflare place headers:** turn on the Managed Transform "Add visitor location headers" (in the Rules section). Without it, Desde dónde leen shows every reader as unknown.
- **Caddy and Cloudflare addresses:** in the Caddyfile's global options, set `trusted_proxies` to Cloudflare's IP ranges (https://www.cloudflare.com/ips/), and let only Cloudflare reach ports 80 and 443. Then the reader-count rate limit sees each reader's real address, and nobody can fake it by skipping Cloudflare.
- **Better Auth's login limits:** set Better Auth's `advanced.ipAddress.ipAddressHeaders` to `["cf-connecting-ip"]`, the header Cloudflare sets with the visitor's address (Better Auth's rate-limit docs, "Connecting IP Address"). Without it every login request shares one limit, and Better Auth warns about it in the app's log.
