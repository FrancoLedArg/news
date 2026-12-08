# Running the app

One Next.js app with Drizzle and PostgreSQL (ADRs 0001, 0015, 0018). It needs Node 24 through fnm, pnpm, and Docker Desktop (on this Mac the CLI is in `~/.docker/bin`).

First time, from the repo root:

```
fnm use --install-if-missing          # Node version from .nvmrc
mkdir -p ~/.config/news
[ -e ~/.config/news/.env ] || sed -e "s/change-me/$(openssl rand -hex 24)/g" .env.example > ~/.config/news/.env
chmod 600 ~/.config/news/.env
ln -s ~/.config/news/.env .env        # the app reads secrets through this link
pnpm install                          # also turns on the pre-commit hook
pnpm exec playwright install chromium
pnpm seed                             # optional: fake categories, posts, ads and widgets
```

Every time:

```
docker compose up -d --wait           # PostgreSQL on 127.0.0.1:5432
pnpm dev                              # the app on http://localhost:3000
```

- Home page: http://localhost:3000. The admin: http://admin.localhost:3000 (ADR 0018; browsers send `*.localhost` to this computer). On the main address `/admin` is a 404.
- Logging in to the admin: `pnpm seed` adds two staff, `admin@botica.test` (Administrador) and `invitado@botica.test` (Invitado); or set `FIRST_STAFF_EMAIL` in `.env` before the first start of an empty database. Type the address at http://admin.localhost:3000/ingresar: without `RESEND_API_KEY` the login link and code are printed in the `pnpm dev` terminal ("Dev mail to …").
- Better Auth's tables (`src/lib/db/authSchema.ts`) are written by its CLI: after changing its config in `src/lib/auth/index.ts`, run `pnpm auth:generate`, then `pnpm db:generate`. Never edit that file by hand.
- `pnpm seed` fills an empty database with fake data (6 categories, 30 posts, ads, widgets, social links). It refuses a database that already has data, and refuses to run with `NODE_ENV=production`. To start over: `docker compose exec postgres dropdb -U news --force news`, then `pnpm seed` (it creates the database again).
- The weather and dollar widgets: in production a timer calls `/internal/refresh` every 30 minutes (ADR 0013); in development nothing does. To fetch SMN and DolarApi and refresh the site once, while `pnpm dev` runs (it answers `{"weather":true,"dollar":true}` when both reads worked):

  ```
  curl -X POST -H "Authorization: Bearer $(grep '^REFRESH_SECRET=' .env | cut -d= -f2-)" http://localhost:3000/internal/refresh
  ```

- Secrets live only in `~/.config/news/.env` (`.env.example` lists them). A worktree needs its own `.env` link to it. Never print, commit or post its values.
- One PostgreSQL server (Compose project `news`) is shared by every copy of the repo. Each copy uses its own database by setting `DATABASE_URL`, and the app (or the tests, or the seed) creates a missing database by itself: `news` for your own dev, `news_checks` for checks.
- Tests: `pnpm test:int` (Vitest, every `src/**/*.test.ts`) and `pnpm test:e2e` (Playwright, `tests/e2e/`, starts its own `pnpm dev` on `PORT`, default 3001). Both empty and refill a test database of their own, never your dev data: the `.env` database's name plus `_test` for Vitest (`news_test`) and `_e2e` for Playwright (`news_e2e`). `scripts/checks.sh` runs every gate on port 3100 with a fresh `news_checks`. Next.js allows one `pnpm dev` per folder, so stop yours before running checks or browser tests in the same folder.
- Schema: change `src/lib/db/schema.ts`, run `pnpm db:generate`, and commit the new SQL file in `src/lib/db/migrations/` (ADR 0015). The app applies new migrations when it starts, in dev too. Never `drizzle-kit push`. Checks fail when a migration is missing.
- The git pre-commit hook runs `scripts/checks.sh`. Never skip it with `--no-verify`.
- After switching branches, run `rm -rf .next/types .next/dev/types` before `pnpm build`. Old route types left by `pnpm dev` make the build fail.

## The production setup on the laptop

The same Docker setup the VPS will run (ADR 0001): the app image, PostgreSQL, Caddy and the cron timer, in `docker-compose.prod.yml`. It is its own Compose project (`news-prod`) with its own database and `media` volume, so it never touches your dev data. It reads the same `.env`.

```
docker compose -f docker-compose.prod.yml up -d --build    # build the app image and start all four
docker compose -f docker-compose.prod.yml logs -f app       # the app's log (or caddy, cron, postgres)
docker compose -f docker-compose.prod.yml exec cron refresh # call /internal/refresh once, like the timer does
docker compose -f docker-compose.prod.yml down              # stop; the data stays in the volumes
docker compose -f docker-compose.prod.yml down -v           # stop and delete the database and images
```

- The site is at http://localhost:8080 (Caddy). Only Caddy is open on the laptop. The app and PostgreSQL are reachable only inside Docker's network.
- Logging in here needs `RESEND_API_KEY`: in production the app never writes login codes to its log, so without the key no code arrives anywhere.
- To rebuild after a code change, run the first command again. The app applies new migrations when it starts.
- The cron container calls the refresh address at :00 and :30. Each call shows "Refreshed the readings and the site" in the app's log.
- At 4:00 (Argentina time) it calls the image clean-up (`/internal/clean-images`, ADR 0016). It deletes images older than 24 hours that nothing uses, and old files in `media/` with no row; the app's log shows "Cleaned up unused images" with the counts.

## Before launch

Steps only a person can do, once, before the real site opens:

- **Resend:** make an account and add the newspaper's domain there. Resend shows the DNS records to add.
- **Cloudflare DNS:** add Resend's SPF and DKIM records, and a DMARC record (`_dmarc`, for example `v=DMARC1; p=none; rua=mailto:<an inbox you read>`). Wait until Resend says the domain is verified.
- **`~/.config/news/.env` on the server:** `RESEND_API_KEY` (from Resend), `EMAIL_FROM_ADDRESS` (an address on the verified domain) and `SITE_URL` (the real `https://` address). Without `RESEND_API_KEY`, production sends no login codes at all.
- **First staff account:** for a new, empty production database, set `FIRST_STAFF_EMAIL` once, start the app, log in, then remove the line.
- **Cloudflare place headers:** turn on the Managed Transform "Add visitor location headers" (in the Rules section). Without it, Desde dónde leen shows every reader as unknown.
- **Caddy and Cloudflare addresses:** in the Caddyfile's global options, set `trusted_proxies` to Cloudflare's IP ranges (https://www.cloudflare.com/ips/), and let only Cloudflare reach ports 80 and 443. Then the reader-count rate limit sees each reader's real address, and nobody can fake it by skipping Cloudflare.
