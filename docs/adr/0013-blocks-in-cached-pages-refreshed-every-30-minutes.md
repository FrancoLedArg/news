# Blocks go straight into cached pages, refreshed on save and every 30 minutes

> 2026-12-08 (#173): readings now live in the `widget_checks` table, one row per call to SMN or DolarApi, good or failed. The site shows the newest good row. The Payload global is gone.

Supersedes ADR 0003. Public pages (Home, Category, Post) are still cached by Next.js and refreshed on demand, so most visits never touch PostgreSQL. What changes is how ads get in. The client wants fixed space with no rotation (#47), so there is nothing to pick at random in the browser. Blocks (ads, promos and widgets) are drawn into the cached page on the server, like posts. Saving or deleting a post, category, image or block marks the whole site as old, and each page is rebuilt on its next visit.

Some changes have no save to trigger them: a block's run dates start or end at midnight, and weather and dollar change on their own. So a timer also refreshes the site. Every 30 minutes, at :00 and :30, a tiny cron container in Docker Compose calls a private address in the app (`/internal/refresh`) over Docker's network with a secret. The app fetches SMN and DolarApi one at a time, saves each good reading with its time in a Payload global, then always refreshes the whole site, even when both fetches failed. The 00:00 run takes care of run dates, so there is no separate midnight job.

"Today" is Argentina time (UTC−3). A block shows from 00:00 on its start day until 23:59 on its end day.

## Considered Options

- **Ads picked in the browser (ADR 0003)**: no longer needed without rotation. It cost a script and sent unused ads with every page.
- **Widgets loaded in the browser**: pages would never rebuild for widgets, but every view would make one more request, and widgets would follow a separate path from blocks. The full-site refresh still covers run dates, and a rebuild is a few small database reads.
- **Payload's jobs queue on a schedule**: `revalidatePath` only works inside a Next.js request and throws in a background job. The job's timers also start only after someone opens the admin or the API. A job would still have to call our own address over HTTP, so it only adds parts and a migration.
- **A crontab line on the VPS**: one line, but it lives outside the repo's Docker setup and can't run on a laptop.
- **A Compose service that sleeps 30 minutes and calls**: its runs drift from the clock, so the run after midnight could be up to 30 minutes late.

## Consequences

- The first visitor after a refresh still gets the old page once. That means an ad can show for one page view after its last day.
- Each visited page rebuilds at most once every 30 minutes, even when nothing changed. That keeps the code simple, and it is light for the VPS.
- A failed fetch keeps the last good value and its time, and never saves an empty one. Pages show "no disponible" when a reading is too old (weather 1 hour, dollar 1 day) or missing, so the refresh must run even when fetches fail.
- The secret is checked in constant time. Caddy also answers 404 for `/internal/refresh` from the internet. The cron container goes straight to the app and never passes through Caddy.
- If refreshes fail or stop, pages go stale. Until Sentry is set up, errors only reach the server log. When it is set up, a Sentry cron monitor alerts on missed or failed runs. A source being down is one grouped Sentry error, not a failed run.
- There is no cron container in development. `docs/running-the-app.md` gives one command that calls the address once.
- Cloudflare caches only images and static files, never HTML, so content changes never need a Cloudflare cache purge.
