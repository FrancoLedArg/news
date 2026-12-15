# Running the app

One Next.js app with Drizzle and PostgreSQL (ADRs 0021, 0022). It needs Node 24 through fnm, pnpm, and Docker Desktop (on this Mac the CLI is in `~/.docker/bin`).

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
docker compose up -d --wait           # PostgreSQL on 127.0.0.1:5432
pnpm dev                              # the app on http://localhost:3000
```

- Errors the dev overlay shows ("1 Issue"), from the browser or the build: ask the running dev server, `curl -s -X POST http://localhost:3000/_next/mcp -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_errors","arguments":{}}}'`. It reports errors from browser tabs open on it.
- Home page: http://localhost:3000. The admin: http://admin.localhost:3000 (ADR 0022; browsers send `*.localhost` to this computer). On the main address `/admin` and `/api/…` are a 404.
- Logging in to the admin: `pnpm seed` adds two staff, `admin@botica.test` (Administrador) and `invitado@botica.test` (Invitado); or, on a database with no staff, set `FIRST_STAFF_EMAIL` in `.env` and log in with that address, which becomes the first staff member. Type the address at http://admin.localhost:3000/login: without `RESEND_API_KEY` the login code is printed in the `pnpm dev` terminal ("Dev mail to …").
- Better Auth's tables (`src/lib/db/authSchema.ts`) are written by its CLI: after changing its config in `src/lib/auth/index.ts`, run `pnpm auth:generate`, then `pnpm db:generate`. Never edit that file by hand.
- `pnpm seed` fills an empty database with fake data (6 categories, 30 posts, ads, widgets, social links). It refuses a database that already has data, and refuses to run with `NODE_ENV=production`. To start over: `docker compose exec postgres dropdb -U news --force news`, then `pnpm seed` (it creates the database again).
- Components: shadcn's go to `src/components/ui/` with `pnpm exec shadcn add <name>`, React Bits Pro's to `src/components/react-bits/` with the item its MCP gives (`install_command`), run the same way. React Bits Pro installs need `REACTBITS_LICENSE_KEY` in `.env`.
- Settings and secrets live only in `~/.config/news/.env` (`.env.example` lists them). `src/env.ts` checks them: a missing or malformed one stops `pnpm dev` and `pnpm build`. A worktree needs its own `.env` link to it. Never print, commit or post its values.
- One PostgreSQL server (Compose project `news`) is shared by every copy of the repo. Each copy uses its own database by setting `DATABASE_URL`, and `pnpm db:migrate`, `pnpm seed` and the tests create a missing database by themselves. With `NODE_ENV=production`, `pnpm db:migrate` refuses to create one: there a missing database means a wrong `DATABASE_URL`.
- Schema: change `src/lib/db/schema.ts`, run `pnpm db:generate`, read and commit the new SQL file in `src/lib/db/migrations/`, then `pnpm db:migrate`. After pulling, run `pnpm db:migrate` too. Never `drizzle-kit push`.
- Checks: `pnpm check` runs them all, cheapest first, and stops at the first failure: `pnpm typecheck` (route types, then TypeScript), `pnpm lint`, `pnpm format:check` (`pnpm format` writes the formatting), the migration check (`pnpm db:generate` must write nothing; if it writes, the check puts the migrations folder back and fails), `pnpm test:int`, `pnpm build` and `pnpm test:e2e`. It needs Docker and stops at once if `pnpm dev` is running in the same folder. It uses its own database, `news_checks`, rebuilt every run (the tests add `_test` and `_e2e` to it), and port 3100, never your dev data. Two copies of the repo running it at once take turns.
- The git pre-commit hook runs `pnpm check`; when every staged file is `.md`, it runs only `prettier --check` on them. `pnpm install` turns it on (`core.hooksPath` set to `.githooks`). Never skip it with `--no-verify`: fix what fails.
- Tests: `pnpm test:int` (Vitest, every `*.test.ts` in `src/` and `tests/`) and `pnpm test:e2e` (Playwright, `tests/e2e/`, one file per screen). Playwright starts its own `pnpm dev` on `PORT`, default 3001, and runs the files in `tests/e2e/site/` on `localhost` and those in `tests/e2e/admin/` on `admin.localhost`. Each empties and migrates a test database of its own before it runs, never your dev data (Vitest also empties every table after each test file): the `.env` database's name plus `_test` for Vitest (`news_test`) and `_e2e` for Playwright (`news_e2e`). Next.js allows one `pnpm dev` per folder, so stop yours before running browser tests in the same folder.

## The production setup on the laptop

The same Docker setup the VPS will run (ADR 0001): the app image, PostgreSQL and Caddy, in `docker-compose.prod.yml`. It is its own Compose project (`news-prod`) with its own database and `media` volume, so it never touches your dev data. It reads the same `.env`.

```
docker compose -f docker-compose.prod.yml up -d --build    # build the app image and start all three
docker compose -f docker-compose.prod.yml logs -f app       # the app's log (or caddy, postgres)
docker compose -f docker-compose.prod.yml down              # stop; the data stays in the volumes
docker compose -f docker-compose.prod.yml down -v           # stop and delete the database and images
```

- The site is at http://localhost:8080 (Caddy). Only Caddy is open on the laptop. The app and PostgreSQL are reachable only inside Docker's network.
- Logging in here needs `RESEND_API_KEY`: in production the app never writes login codes to its log, so without the key no code arrives anywhere.
- To rebuild after a code change, run the first command again. Its `pre_start` step applies new migrations before the app starts.
- At 4:00 (Argentina time) it calls the image clean-up (`/internal/clean-images`, ADR 0016). It deletes images older than 24 hours that nothing uses, and old files in `media/` with no row; the app's log shows "Cleaned up unused images" with the counts.

## Before launch

Steps only a person can do, once, before the real site opens:

- **Resend:** make an account and add the newspaper's domain there. Resend shows the DNS records to add.
- **Cloudflare DNS:** add Resend's SPF and DKIM records, and a DMARC record (`_dmarc`, for example `v=DMARC1; p=none; rua=mailto:<an inbox you read>`). Wait until Resend says the domain is verified.
- **`~/.config/news/.env` on the server:** `RESEND_API_KEY` (from Resend), `EMAIL_FROM_ADDRESS` (an address on the verified domain) and `SITE_URL` (the real `https://` address). Without `RESEND_API_KEY`, production sends no login codes at all.
- **First staff account:** for a new, empty production database, set `FIRST_STAFF_EMAIL` once, start the app, log in, then remove the line.
- **Cloudflare place headers:** turn on the Managed Transform "Add visitor location headers" (in the Rules section). Without it, Desde dónde leen shows every reader as unknown.
- **Caddy and Cloudflare addresses:** in the Caddyfile's global options, set `trusted_proxies` to Cloudflare's IP ranges (https://www.cloudflare.com/ips/), and let only Cloudflare reach ports 80 and 443. Then the reader-count rate limit sees each reader's real address, and nobody can fake it by skipping Cloudflare.
- **Better Auth's login limits:** set Better Auth's `advanced.ipAddress.ipAddressHeaders` to `["cf-connecting-ip"]`, the header Cloudflare sets with the visitor's address (Better Auth's rate-limit docs, "Connecting IP Address"). Without it every login request shares one limit, and Better Auth warns about it in the app's log.
