# Coding standards

How a ticket is built and how code is written here. Decisions and their reasons are in `docs/adr/`, the domain's words in `GLOSSARY.md`.

## Building a ticket

To **raise** something with Franco: in a session with him, ask him; in an `/implement-spec` run, open an issue labelled `ready-for-human` (`docs/agents/issue-tracker.md`) that blocks the ticket, with the flow traced, the research and the options, and stop that ticket while the other tickets go on.

1. Read the ticket, its parent spec, `GLOSSARY.md` and the ADRs it touches.
2. Design before code. In the session, before writing any code, name the kind of problem the ticket solves (an autosave that must outlive its page, live updates between users, a long upload) and how that kind is usually solved. Then set out the change: the parts it touches, the documented way of each library it uses for that exact case (read for the pinned version), one alternative and why you did not pick it, every new piece it adds (function, hook, component, state, effect, ref, context, package), and the flow it sets off, step by step: what runs, when, and on which page. Name the documentation page each part follows, one page per part (the login form: React Hook Form's "Multi-step forms" for the steps, "Server Actions" for each request and its pending state). A part no page shows is searched again by its goal, not its mechanism, across the docs of every tool in the stack. When still no page shows it, the stack does not support that approach: change the approach and keep the stack. Research with the `research` skill how products built on this same stack solve it, pick an approach whose every part is documented, and raise it with what it changes in the spec or in this file. An approach that relies on a tool's internals (its source, an internal header, a build file) is reported as unsupported. Judge that design against this file, and keep a new piece only when something in the ticket needs it and no library already does the job.
3. Work test first with the `tdd` skill. Logic and data rules: a failing test first. Screens: a Playwright test for each acceptance criterion a person checks in the browser. A trivial change (a text, a style) needs no test.
4. Review each ticket before it is saved, in this order, and fix what each step finds. In an `/implement-spec` run this happens before the ticket is merged into the integration branch; the session that runs the spec starts the reviews its implementers can't. A finding that names a library's documented way is fixed, or raised with Franco:
   1. `pnpm check` passes.
   2. `/code-review` against the ticket. Each behaviour the Spec review reports as not asked for is removed, or raised with Franco.
   3. Libraries and flow: the Standards review names the documentation page each part follows (the library's skill lists them, when it has one); a part with no page, or built differently from its page, is a finding. It then traces the flow end to end through each tool's docs: what runs, when, and on which page (an autosave: typing, the wait, the action, its request, leaving the page, coming back). A piece that exists because a test failed is explained by that trace; one that hides a symptom whose cause lies elsewhere is a finding, fixed at the cause in its documented way. A part that works only through a tool's internals is a finding, even when its test passes. A kind of problem solved differently from the usual way, without a raised proposal, is a finding.
   4. React code: a subagent with a fresh context reads every rule file of `vercel-react-best-practices` and `vercel-composition-patterns` and reports each rule as a finding, passes or not relevant.
   5. Changes to logins, stored data, user input, dependencies or secrets: a subagent with a fresh context reviews the security of the ticket's work: the diff against the branch it started from, plus untracked files.
5. Save the work as `AGENTS.md` says. The final message lists what you checked, what you did not check, and every place the work differs from the ticket or your design, with the reason.

## Agreed stack

One tool for each job (ADR 0025 says why); versions and Context7 IDs are in `docs/libraries.md`. Code that does one of these jobs another way is a bug, even when the tests pass. Before writing, look up the tool's documented way for that exact case. The review reports a listed case built another way as a violation.

- **App and routing**: Next.js. Read `node_modules/next/dist/docs/` for the installed version first. Cache Components is on: leaving a page hides it with Activity rather than unmounting it (`guides/preserving-ui-state.md`); its state stays and its effects' cleanups run.
- **Database**: PostgreSQL through Drizzle, as the Database section below says.
- **Server actions**: next-safe-action. Every action is a next-safe-action action. Two saves are not actions: the posts' autosave and the photo upload (Reading and writing data, below).
- **Forms**: React Hook Form, `@next-safe-action/adapter-react-hook-form`, `@hookform/resolvers/zod`. Field values and field errors live in the form; the result of a request that belongs to no field (a general error, a notice) lives in the action's state, as the "Server Actions" page does; a save that is a route handler called with `fetch` keeps a failed request in `root.server`, as the "Server errors" page does. Each part of a form follows its page of the docs: the `react-hook-form` skill maps each case to its page.
- **Outside data**: zod. Action input, settings and fetched JSON are parsed with a zod schema before use. A URL param is checked in its nuqs definition, by a zod schema or a fixed list of values.
- **URL state**: nuqs. A list's params are defined once, for the page and its controls; the `nuqs` skill maps each case to its page of the docs.
- **Settings and secrets**: t3-env. Read through the checked `env` from `src/env.ts`, never `process.env`.
- **Login**: Better Auth. `authClient` in the browser, `auth` on the server.
- **Admin UI**: shadcn/ui on Base UI, Tailwind, wearing React Bits Pro App UI's `default` style as `docs/admin-design.md` writes it down. Screens use only the design system's components. A new screen takes an App UI block as its layout reference and is built with our components; App UI blocks are never installed. A missing part is built from shadcn's Base UI bases, styled from `docs/admin-design.md`, and joins the system. Load the `shadcn` skill.
- **Site UI**: Tailwind, React Bits Pro. Our own JSX. React Bits Pro components live in `src/components/react-bits/` as installed, and are changed only there. Interactive controls (menus, dialogs) use shadcn's Base UI bases with the site's look.
- **Icons**: Hugeicons. The only icon set, also set as shadcn's `iconLibrary`.
- **Editor**: Lexical. Extensions, as the docs for the installed version show.
- **Images**: sharp, through `src/lib/sharp.ts`, which lets it open only JPEG, PNG and WebP. Shown with `next/image`, whose optimizer is off.
- **Animation**: motion. `motion/react`.
- **Dark mode**: next-themes. Set up as the shadcn docs show.
- **Email**: resend.

## Automated checks

- `pnpm check` runs every check, cheapest first, and stops at the first failure: types, lint, formatting, migrations, Vitest, the build, Playwright. It runs on this computer, with its own database (`news_checks`) and port (3100); two copies of the repo running it at once take turns behind one lock. There is no CI until the launch.
- The git pre-commit hook runs `pnpm check`. A commit of only `.md` files runs just Prettier on them.
- Prettier writes the formatting and the order of Tailwind classes, with its default options. Run it rather than fixing either by hand.
- The lint refuses ticket and ADR numbers in comments (`#123`, `ADR 0015`), reading only real comments.
- A lint error names the right way: follow it. To skip a rule on one line, write `// eslint-disable-next-line <rule> -- <reason>`; the review reads every one.
- An indexed read can be `undefined` (`noUncheckedIndexedAccess`): handle the missing case.
- `src/components/react-bits/` stays as installed: Prettier and ESLint skip it.

## Where things go

- `src/app/` holds the routes, in two groups: `(site)` and `(admin)/admin`. Route folders and URLs are in English.
- A route keeps what only it uses in its private folders: `_components/`, `_hooks/`, `_utils/`. What two or more routes use moves up to `src/components/`, `src/hooks/` or `src/utils/`. There are no folders that group by topic, except `src/components/form/`.
- `src/components/form/` holds the parts forms are made of (`TextField`, `MultiSelectField`, `CharacterCount`). A shared field takes `name` and knows no form; what belongs to one screen is put together in its route (`PostCategories`).
- A list's controls are shared components in `src/components/`. The search and the order each read and write their own URL param; the pages show the number the page gives them. The filter controls take a value and report a change, and a component of the route (`PostFilters`) writes the filters to the URL.
- The params every list has are defined in `src/utils/listSearchParams.ts`; those of one list, with the loader its page reads, in `_utils/searchParams.ts` of its route.
- `src/actions/<thing>/<action>.ts` holds every server action (`posts/createPost.ts`, `categories/deleteCategory.ts`).
- `src/app/api/` holds the route handlers: Better Auth's, `posts/[id]/route.ts`, the posts' autosave, and `images/route.ts`, the photo upload. `src/app/media/[file]/route.ts` sends the uploaded photos, on both addresses.
- `src/lib/` holds each library's setup (`db/` with the schema and migrations, `auth/`, the next-safe-action client) and `validation/<thing>.ts`, the zod schemas that an action and its form both import.
- `src/data/<thing>.ts` holds every read a page shows (`getPostsList`, `getCategory`): Next's Data Access Layer.
- `src/components/ui/` holds shadcn's components and `src/components/react-bits/` holds React Bits Pro's, both as their installer writes them. shadcn's are then restyled to `docs/admin-design.md` in their classes and `cva` variants only, keeping their names and props, and their texts are in Spanish. A part may gain a prop that only passes on a setting of the Base UI part it wraps (`anchor` in `ui/popover.tsx`). Two exceptions, approved by Franco: `ui/spinner.tsx`, whose installed Hugeicons version failed the type check, and `ui/pagination.tsx`, whose page links are Next's `Link` with the button's classes, as shadcn's Next.js note shows, because Base UI's Button makes a link read as a button.
- `src/env.ts` holds the settings, and `next.config.ts` imports it so a missing value fails the build. `drizzle.config.ts` sits at the repo root.

## Reading and writing data

- A page never queries the database. Every read it shows is a function in `src/data/<thing>.ts`, which starts with `import "server-only"`, checks who is asking when the data is not public, and returns only what the screen shows (Next's data security guide, "Data Access Layer"). A rule about what someone may see lives there, with a Vitest test. Writes stay out of it. A page reads top to bottom: its permission, its URL params, one block of reads, then the JSX; any other local function or branch is a review finding unless the ticket asks for the behaviour it serves.
- Every write is a server action, except the posts' autosave and the photo upload (below). An admin action is built on `authActionClient`, for any staff member, or `adminActionClient`, for an Administrador only (`src/lib/safeAction.ts`); the action parses its input with the schema from `src/lib/validation/`, then does its own Drizzle work and rules: it refuses a row that isn't there (finding it first, or from what a delete's `returning` gives back), and refuses what a rule forbids.
- A save that must reach the server after its page is left is a route handler called with `fetch`, because Next sends a server action to the page on screen: only the posts' autosave needs it (`docs/research/autosave-on-leave.md`). A file is uploaded the same way, because Next takes only small files in an action, and its route is left out of the proxy's `matcher`, which cuts a body at 10 MB. The handler checks the request's `Origin` and the session with `getRouteSession` (`src/lib/auth/getRouteSession.ts`), parses its input with the schema from `src/lib/validation/`, then does its own Drizzle work and rules, as an action does.
- An action refuses in the documented ways: `returnValidationErrors` for one field, `returnServerError` with a Spanish message for staff when a rule forbids the change. Anything unexpected goes through `handleServerError`, which logs it and returns a general message.
- Admin pages check who may open them in each `page.tsx`, with `requireAuth()` (`src/lib/auth/requireAuth.ts`), which returns the session; a page for an Administrador only calls `requireAuth("admin")`, which shows "No tiene permiso" to anyone else, and has a Playwright test that an Invitado sees "No tiene permiso". A layout does not re-run on navigation, so it does not guard a page.
- A parallel-route slot's page (the frame's `@trail`) checks the session itself, or through the `src/data/` function it reads ("Authorize inside each slot's page", Next's parallel routes) and shows nothing to someone who may not see it; `forbidden()` and `notFound()` are for the page beside it. A slot that reads the session or the database has its own `loading.tsx` ("Loading and Error UI").
- The site's cached reads use `'use cache'` with `cacheTag` naming each table they read, and `cacheLife('max')` unless they depend on time, as Next's caching guide shows.
- An action that changes something readers see calls `updateTag` with each table it writes. One that changes only what staff see calls `refresh()` (Next's server actions guide, "Choosing a cache update"). Draft saves and reader counts refresh nothing.
- Code that reads the session, headers, `params` or `searchParams` renders inside a Suspense boundary, as Next's caching guide requires. A page that needs the session reads it in `page.tsx`, one component, and the segment's `loading.tsx` is its boundary. A hand-written `<Suspense>` is only for streaming part of a page that shows the rest without that read.

## Database

- The tables are in `src/lib/db/schema.ts` and their relations in `src/lib/db/relations.ts`, in one `defineRelations`. Each table arrives with the feature that needs it. The one exception is Better Auth's tables: its CLI writes them to `src/lib/db/authSchema.ts`, which nobody edits by hand (ADR 0024).
- IDs are numbers: `integer().primaryKey().generatedAlwaysAsIdentity()`. Better Auth's tables too, through its `generateId: "serial"` option.
- Code uses camelCase and the database snake_case: every table of ours is a `snakeCase.table()`, so a column's name is written once.
- Every table has `createdAt` and `updatedAt`. A moment is `timestamp({ withTimezone: true })`, a calendar day is `date`, and "today" is always worked out in Argentina time (`America/Argentina/Buenos_Aires`), as is every date on screen.
- The database enforces required columns, unique values, foreign keys and fixed lists of values (`pgEnum`). Every other rule lives in the action that writes the data. No triggers.
- Queries follow the `drizzle` skill: every read goes through relational queries (`db.query`), with its filter as an object. The SQL-style builder is for writes, row locks and grouped totals; `db.$count` counts a whole table.
- A schema change ships with its migration in the same commit: `pnpm db:generate` writes the SQL, which you read before committing, and `pnpm db:migrate` applies it. Never `drizzle-kit push`.
- Migrations are applied by `drizzle-kit migrate` everywhere: by `pnpm dev` each time it starts, by the test setup on its own database before tests run, and in production by a Docker Compose `pre_start` step, so the new app never starts on an old database.

## Tests

- Vitest tests sit next to their file as `name.test.ts`, against a real PostgreSQL database. Actions are called directly, with two mocks only: the session, and `next/cache`, whose `updateTag` and `refresh` fail outside a running app; the test checks which of them the action called. The database is never mocked.
- Playwright tests are in `tests/e2e/`, one file per screen. They find elements by role or visible text, and use relative URLs. Before measuring, reloading or navigating, a test waits on a web-first assertion (`toBeVisible`, `toHaveURL`), and after a click that changes the URL, on `toHaveURL` before the next action (Playwright's "Navigations"). Each test gets data of its own, named from `test.info().testId` (Playwright's "Give each test its own backend data"): staff come from `logInBrowser` and `saveTestStaff`, which take a name, never an email.
- Tests start from an empty database. Test data and `pnpm seed` are written with Drizzle directly (helpers in `tests/helpers/`), never by clicking or with raw SQL. Each feature adds its own seed data to `pnpm seed` in the ticket that adds its tables.

## Styling

- Style with Tailwind classes in the JSX.
- Each side has its own theme file: `src/app/(site)/styles.css` for the site's colours, fonts and marks, and `src/app/(admin)/admin/styles.css` for shadcn's variables and the type scale in App UI `default`, light and dark (the file shadcn's `components.json` names). Admin text sizes come from its `type-*` utilities, not Tailwind's `text-sm`/`font-medium`.

## Settings and dependencies

- A new setting or secret gets its check in `src/env.ts` and a placeholder in `.env.example`. Never log or print a secret.
- Packages are pinned to exact versions. Before adding one, raise it with Franco: what it saves over writing the code, its size, and whether it is maintained. Install it only on his yes.

## The structure worth keeping

- Write the structure worth keeping: the library's documented way, and the root cause fixed once in the shared code. Call library hooks and APIs directly, as their docs show. When that structure is only a little longer than the smallest fix, take it. When it is much bigger or reaches outside the ticket, raise it with Franco, with both options side by side.
- Write code where it is used. A function of our own exists when two callers need it; components, hooks, server actions, the reads in `src/data/` and a library's setup file are exempt. The review reports each one with fewer callers.
- A ticket that changes how something works also removes what served the old way: its guards, branches, comments and tests.
- Build what the ticket asks for. A redesign that comes up during a ticket becomes its own sub-issue; options, settings and code "for later" wait until something needs them.
- Each new `useEffect`, `useState`, `useRef` or context needs a reason the library cannot cover. One that copies what a library already holds is a bug.
- When a component renders too often, measure and fix why before reaching for `useMemo`, `useCallback` or `memo`.
- When a lint rule or a test pushes the code into an odd shape, stop and raise it with Franco instead of bending the code.
- React code follows every rule of `vercel-react-best-practices` and `vercel-composition-patterns`; the review checks each one.

## Comments

- A comment says, in one line, a why the code cannot show.
- Code carries no references to tickets, ADRs or prototypes.
- A choice that needs a comment to defend it is a question for Franco, not a comment.
- When you touch a file, check each comment in what you change still earns its place.

## Decisions and ADRs

- Write an ADR only for a decision that is hard to reverse, surprising without context and the result of a real trade-off. It says what was decided, why, and the options turned down; it names no files, functions or steps.
- ADRs are context, not law. When the work collides with one, raise it with Franco.
- When a decision changes, the same commit deletes the old ADR (git keeps it), writes the new one and fixes every doc that repeats the old decision (`CODING_STANDARDS.md`, `GLOSSARY.md`, `docs/design-sources.md`). Code that still follows the old decision gets a ticket.

## Names and language

- Code uses the glossary's terms and avoids its "Avoid" words.
- Components are one file each, `PascalCase.tsx`, with their test beside them as `PascalCase.test.tsx`, side by side in `_components/` or `src/components/`. Hooks are `useThing.ts`, other modules `camelCase.ts`, actions a verb and a thing (`createPost.ts`). Route folders are kebab-case.
- Code, comments, test names, docs and commit messages are in English. Everything readers and staff see on screen is in Spanish, worded as the spec, its boards or Franco give it, and pages are `lang="es"`. A text none of them gives: ask him in a session; in an `/implement-spec` run, write it in formal neutral Spanish and list it in the run's report.
- Commit messages say what changed for readers or staff.
