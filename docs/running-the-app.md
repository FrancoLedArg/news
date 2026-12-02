# Running the app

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

- Home page: http://localhost:3000. Admin: http://localhost:3000/admin.
- Staff log in with an emailed link or 6-digit code (ADR 0009). Without `RESEND_API_KEY` (the laptop) nothing is sent: the `pnpm dev` output shows a "Dev mail to …" line with the link and the code.
- An empty database has no staff, and the login has no sign-up. Set `FIRST_STAFF_EMAIL` in `.env` and start the app once: that address becomes the first staff account.
- The weather and dollar widgets: in production a timer calls `/internal/refresh` every 30 minutes (ADR 0013); in development nothing does. To fetch SMN and DolarApi and refresh the site once, while `pnpm dev` runs (it answers `{"weather":true,"dollar":true}` when both reads worked):

  ```
  curl -X POST -H "Authorization: Bearer $(grep '^REFRESH_SECRET=' .env | cut -d= -f2-)" http://localhost:3000/internal/refresh
  ```

- Secrets live only in `~/.config/news/.env` (`.env.example` lists them). A worktree needs its own `.env` link to it. Never print, commit or post its values.
- One PostgreSQL server (Compose project `news`) is shared by every copy of the repo. Each copy uses its own database by setting `DATABASE_URL`, and Payload creates a missing database by itself: `news` for your own dev, `news_checks` for checks.
- Tests: `pnpm test:int` (Vitest, `tests/int/`, uses the database in `DATABASE_URL`) and `pnpm test:e2e` (Playwright, `tests/e2e/`, starts `pnpm dev` on `PORT`, default 3000). `scripts/checks.sh` runs every gate on port 3100 with a fresh `news_checks`. Next.js allows one `pnpm dev` per folder, so stop yours before running checks or browser tests in the same folder.
- Schema: in dev, Payload updates the database to match the code. Any change to collections or fields also needs `pnpm payload migrate:create <name>`, committed in `src/migrations/` (ADR 0004). Checks fail when one is missing.
- After changing collections, run `pnpm generate:types` and `pnpm generate:importmap` and commit the results.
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
- At 4:00 (Argentina time) it calls the image clean-up, which deletes every image uploaded more than 24 hours ago that no post, saved version or ad points to. To run it once: `docker compose -f docker-compose.prod.yml exec cron clean-images`.

## Before launch

Steps only a person can do, once, before the real site opens:

- **Resend:** make an account and add the newspaper's domain there. Resend shows the DNS records to add.
- **Cloudflare DNS:** add Resend's SPF and DKIM records, and a DMARC record (`_dmarc`, for example `v=DMARC1; p=none; rua=mailto:<an inbox you read>`). Wait until Resend says the domain is verified.
- **`~/.config/news/.env` on the server:** `RESEND_API_KEY` (from Resend), `EMAIL_FROM_ADDRESS` (an address on the verified domain) and `SITE_URL` (the real `https://` address). Without `RESEND_API_KEY`, production sends no login codes at all.
- **First staff account:** for a new, empty production database, set `FIRST_STAFF_EMAIL` once, start the app, log in, then remove the line.
- **Cloudflare place headers:** turn on the Managed Transform "Add visitor location headers" (in the Rules section). Without it, Desde dónde leen shows every reader as unknown.
- **Caddy and Cloudflare addresses:** in the Caddyfile's global options, set `trusted_proxies` to Cloudflare's IP ranges (https://www.cloudflare.com/ips/), and let only Cloudflare reach ports 80 and 443. Then the reader-count rate limit sees each reader's real address, and nobody can fake it by skipping Cloudflare.
