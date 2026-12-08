# Staff log in with email codes, and have one of two roles

Supersedes ADR 0009. Staff still log in by typing their email address: the app emails a link and a 6-digit code, valid for 5 minutes and usable once. There are no passwords. What changed is how it is built, and that staff now have roles (#167).

- **Better Auth on its own** (no Payload plugin): `src/lib/auth/index.ts`, with the email-code plugin (no sign-up, codes stored hashed) and the admin plugin. Its tables are Better Auth's own (`user`, `session`, `account`, `verification`), written by its CLI (`pnpm auth:generate` → `src/lib/db/authSchema.ts`), with number IDs (`generateId: "serial"`). Nobody edits that file by hand; a test checks its names stay `snake_case`. The secret is `BETTER_AUTH_SECRET`.
- **Two roles**, in one file, `src/lib/auth/permissions.ts`: `admin` (everything, except impersonate and set a password) and `guest` (writes, publishes and trashes posts, creates categories from the post form, reads the statistics; no Publicidad, Datos del sitio or Staff). New people are guests; `FIRST_STAFF_EMAIL` becomes the first admin of an empty database. On screen: Administrador and Invitado.
- **One gate:** every admin page and every server action calls `requireStaff(permission)` (`src/lib/auth/requireStaff.ts`): first the login, then the permission. Actions get it from one next-safe-action middleware (`src/lib/safeAction.ts`). The menu reads the same permissions to hide what a role can't open.
- **Acceso off = ban**, with no end date: it deletes the person's sessions and refuses new logins ("Esta cuenta no tiene acceso al panel."). A blocked address gets no email, and the screen says the same as for an unknown one.
- **Sessions** last 12 hours and are never extended. No cookie cache, so a block or a role change counts on the next click.
- **Email** goes through the `resend` package ("Entrar al panel de BOTICA", from `EMAIL_FROM_ADDRESS`). Without `RESEND_API_KEY`, development prints the link and code in the server log, and production sends nothing and logs an error.

## Considered Options

- **No roles, all staff equal** (the old rule): the owner wanted a way to let a guest write without touching ads, site data or staff.
- **Our own `staff` table with Better Auth mapped onto it**: more config to keep in step with Better Auth for no gain; its default names are fine.

## Consequences

- Each staff member's inbox is still the key to the admin, so staff should protect their email with two-step login.
- Nobody can block themselves, delete themselves or change their own role, and a person with posts can't be deleted (ticket 9, #181), so there is always an admin.
- Better Auth updates are reviewed like any dependency; every login change gets a security review.
