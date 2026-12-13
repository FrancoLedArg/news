# One app, two addresses, the site served from the cache

Replaces ADR 0013 and ADR 0018. The public site and the admin are one Next.js app (one build, one container), answering on two addresses: the site on the main address and the admin on `admin.` in front of it. The login cookie lives only on the admin's address, so the site never knows who is logged in and serves every reader the same cached copy.

The site's pages are cached with Next's Cache Components. Every cached read is tagged with each table it reads, and every action that changes something readers see refreshes the tags of the tables it writes, so staff see their change at once and nothing else is rebuilt. Draft saves and reader counts refresh nothing. What changes with time and has no save to trigger it (an ad's run dates, weather, the dollar) gets a cache lifetime instead, so no timer container is needed.

Revisit this if one admin comes to run several sites, the site moves to a different host from the admin, or separate teams work on each side.

## Considered Options

- **Two apps in a Turborepo monorepo.** Rejected: the admin could not refresh the site's cache from its own actions (it would need a webhook and lose read-your-own-writes), the preview and the uploaded images would have to cross apps, and the small server would run two apps.
- **The admin under `/admin` on the main address.** Rejected: the login cookie would reach the public site and break its shared cache.
- **One tag for the whole site.** Rejected: simpler to call, but it rebuilds everything on every save, and Next's docs tag by kind of data so a refresh stays precise.
- **A cron container that refreshes the site every 30 minutes (ADR 0013).** Rejected: cache lifetimes do the same job without a container, a private address and its secret.
- **Next's previous caching model.** Rejected: it needed workarounds to cache list pages; Cache Components is the model Next documents and enables by default.
