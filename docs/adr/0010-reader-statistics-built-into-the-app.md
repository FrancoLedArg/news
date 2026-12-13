# Reader statistics are built into the app

The site counts reader visits itself and shows the numbers on a statistics page inside the staff admin. Because pages are cached and identical for everyone (ADR 0022), a small browser script reports each visit to the app. The app keeps running totals per post per day, split by source (Facebook, WhatsApp, Google, direct…), and site-wide totals per day by device (phone or computer) and by province (or country, outside Argentina), not one row per visit, so a viral post adds little to the database. The province comes from the location Cloudflare adds to each request (its "Add visitor location headers" setting, free plan), read when the visit is counted and never stored with anything else. It also counts clicks on the post page's share buttons, per post, per network, per day. It stores no IP addresses and sets no cookies, so the site needs no cookie banner.

The owner sees the statistics as a staff member, behind the same email login (ADR 0017). The first version covers what a newsroom owner usually asks for: visits over time, the posts that did best and worst, which categories and publish times work, where readers come from, where they read from (the client asked for this, #104), and shares (#112). Anything more arrives as new tickets.

## Considered Options

- **Umami, self-hosted**: a ready dashboard with more reports, but it has its own password login (fingerprint login would need Cloudflare Access and Google on top), runs as one more program on the server, and can't easily feed site features like a "most read" box.
- **PostHog**: rejected because the data lives with them and a news site could outgrow the free tier.

## Consequences

- We build and maintain every report, and each new one is a ticket.
- Bots are filtered by simple rules and unique visitors are not counted, so the numbers are good for comparing posts and days, not exact head counts.
- The owner holds a normal staff account, so he can also write and edit posts. A view-only account type would need new work if that ever matters.
