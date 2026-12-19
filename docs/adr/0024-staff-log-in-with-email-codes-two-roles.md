# Staff log in with email codes, and have one of two roles

Replaces ADR 0017 (#227). Staff log in by typing their email address: the app emails a 6-digit code, valid for 5 minutes, usable once and for at most 3 tries, and they type it on the login screen. There are no passwords and no open sign-up.

- **Better Auth on its own**, with its email-code and admin plugins, on the admin's address (ADR 0022). Its tables keep Better Auth's own names (`user`, `session`, `account`, `verification`) with number IDs, and its CLI writes them in a schema file of their own that nobody edits by hand; the rest of the schema stays in one file. Pending codes are stored encrypted with the auth secret.
- **Two roles:** Administrador (everything, except impersonate and set a password) and Invitado (writes posts and sends them to review, picks among existing categories, reads the statistics; no Categorías screen, Publicidad, Datos del sitio or Staff). Since #229 an Invitado no longer publishes: the client has several writers, and a guest could publish something harmful. Their new posts and their edits to published posts go to review, and any Administrador publishes them or sends them back. A writer trusted to publish without review would need a third role, left until a real one appears. Nor does an Invitado create categories from the post form any more: every category shows in the site's menu at once (#94), so a guest's new one would reach readers without review. New people are Invitado; the first staff member of an empty database is Administrador.
- **One gate, two levels:** every admin page and every admin action is open to any staff member or to an Administrador only. It checks the login first, then the role, and the menu hides what an Invitado can't open. After logging in, staff always land on Inicio.
- **Acceso off = ban**, with no end date: it deletes the person's sessions and refuses new logins. A blocked or unknown address gets no email, and the screen says the same as for a known one.
- **Sessions** follow Better Auth's defaults: they last 7 days and are extended once a day while the person uses the admin. No cookie cache, so a block or a role change counts on the next click.
- **Limits** are Better Auth's defaults: per address, at most 3 codes a minute and 3 login tries every 10 seconds, in production.
- **Email** goes through Resend in production only; its key is a required setting, so the app never runs without one. Development always prints the code in the server log.

## Considered Options

- **Passwords**: more screens (reset, change) and more risk, for a team of one or two people.
- **A link that logs in**: fails when the email is opened on the phone and the admin on the computer.
- **A link besides the code** (first decided in #227, dropped while building the login in #238): a second way in to build and test, when typing six digits is enough.
- **Passkeys**: more to build and support than the team needs.
- **No roles, all staff equal**: the owner wanted a way to let a guest write without touching ads, site data or staff.
- **A permission for each action, in a table per role** (first decided in #167, dropped while building the roles in #240): with two roles every row of the table is "any staff member" or "Administrador only", so checking the role says the same with less code. A third role would bring the table back.
- **Sessions of 12 hours, never extended (ADR 0017)**: a new code every working day for no real gain on an admin this small.
- **Codes stored hashed (ADR 0017)**: a 6-digit code has a million values, so its hash can be reversed at once; Better Auth's docs recommend encrypting it.
- **Our own `staff` table, or Better Auth's tables written by hand into the one schema file**: more to keep in step with Better Auth for no gain.

## Consequences

- Each staff member's inbox is the key to the admin, so staff should protect their email with two-step login.
- Nobody can block themselves, delete themselves or change their own role, and a person with posts can't be deleted, so there is always an Administrador.
- Behind Cloudflare, Better Auth must read the reader's address from Cloudflare's own header, and only Cloudflare may reach the server; otherwise every request shares one limit.
- Better Auth updates are reviewed like any dependency; every login change gets a security review.
