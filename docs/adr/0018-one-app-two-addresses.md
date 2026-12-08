# One app, two addresses

Supersedes ADR 0007. The public site and the admin are still one Next.js app, one build and one container, but they answer on two addresses (#171): the site on the main address and the admin on `admin.` in front of it (`admin.botica.com.ar`; locally `admin.localhost:3000`, which browsers send to this computer by themselves). The exact domain waits on the client.

- **Folders:** `src/app/(site)/` and `src/app/(admin)/admin/`, each with its own root layout and `styles.css`. The real `admin` folder is needed because both sides have a `/` page. Better Auth's `api/auth`, `media/` and `internal/` sit at the top of `src/app/`.
- **`src/proxy.ts`** reads the Host header. On `admin.…` it rewrites every path to `/admin/…` (the admin's `/notas` is the app's `/admin/notas`) and lets `/api/…` through. On the main address `/admin…` and `/api/…` are not found. It does not check logins; each page and action does (ADR 0017).
- **The login cookie lives only on the admin's address** (Better Auth's `baseURL` is the admin's address), so the public site never knows who is logged in and its pages stay cached for everyone. The login email's link points to the admin's address too. Vista previa moves there (ticket 5, #177).
- The admin's address comes from `SITE_URL` (`src/utils/adminUrl.ts`), so there is no second setting to keep in step.

## Considered Options

- **Two Next.js apps:** a shared package, the refresh over the network, a shared media disk, a login that crosses addresses for the preview, and two containers on one small server. Not worth it now.
- **The admin under `/admin` on the main address** (as with Payload): the login cookie would reach the public site, and the site's addresses and the admin's would share one space.

## Consequences

- Launch needs both names in DNS and in Caddy, which must pass the original Host header (it does by default). Its steps are in the launch issue (#185).
- Revisit if the publication grows into several sites sharing one admin, or the public site moves to a different host.
