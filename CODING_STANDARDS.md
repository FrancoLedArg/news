# Coding standards

How a ticket is built and how code is written here. Decisions and their reasons are in `docs/adr/`, the domain's words in `GLOSSARY.md`. The code layout and tests (#215) and the automated checks (#218) are still being decided; each adds its section here when it closes.

## Building a ticket

1. Read the ticket, its parent spec, `GLOSSARY.md` and the ADRs it touches.
2. Design before code. In the session, before writing any code, set out the change: the parts it touches, the documented way of each library it uses for that exact case (read for the pinned version), one alternative and why you did not pick it, and every new piece it adds (function, hook, component, state, effect, ref, context). Judge that design against this file, and keep a new piece only when something in the ticket needs it and no library already does the job.
3. Work test first with the `tdd` skill. Logic and data rules: a failing test first. Screens: a Playwright test for each acceptance criterion a person checks in the browser. A trivial change (a text, a style) needs no test.
4. Review before saving, in this order, and fix what each step finds:
   1. The checks pass.
   2. `/code-review` against the ticket.
   3. React code: a subagent with a fresh context reads every rule file of `vercel-react-best-practices` and `vercel-composition-patterns` and reports each rule as a finding, passes or not relevant.
   4. Changes to logins, stored data, user input, dependencies or secrets: `/security-review`.
5. Save the work as `AGENTS.md` says. The final message lists what you checked, what you did not check, and every place the work differs from the ticket or your design, with the reason.

## Agreed stack

One tool for each job (ADR 0021 says why); versions and Context7 IDs are in `docs/libraries.md`. Code that does one of these jobs another way is a bug, even when the tests pass. Before writing, look up the tool's documented way for that exact case.

| Job | Tool | Done right |
| --- | --- | --- |
| App and routing | Next.js | Read `node_modules/next/dist/docs/` for the installed version first. |
| Database | PostgreSQL through Drizzle | Every schema change ships with its migration. |
| Server actions | next-safe-action | Every action is a next-safe-action action. |
| Forms | React Hook Form, `@next-safe-action/adapter-react-hook-form`, `@hookform/resolvers/zod` | Values and errors live in the form. Look up the documented way for the case: a form that saves through an action (`useHookFormAction`), parts of a form in child components (`FormProvider` + `useFormContext`), a custom control (`useController`), a list of fields (`useFieldArray`), several steps (the "Multi-step forms" page). |
| Outside data | zod | Action input, settings, fetched JSON and URL params are parsed with a zod schema before use. |
| Settings and secrets | t3-env | Read through the checked `env`, never `process.env`. |
| Login | Better Auth | `authClient` in the browser, `auth` on the server. |
| Admin UI | shadcn/ui on Base UI, Tailwind | Screens use only the design system's components, styled to look A. A missing part is built from shadcn's Base UI bases and joins the system. Load the `shadcn` skill. |
| Site UI | Tailwind, React Bits Pro | Our own JSX. React Bits Pro components live in `src/components/react-bits-pro/` as installed, and are changed only there. Interactive controls (menus, dialogs) use shadcn's Base UI bases with the site's look. |
| Icons | Hugeicons | The only icon set, also set as shadcn's `iconLibrary`. |
| Editor | Lexical | Extensions, as the docs for the installed version show. |
| Images | sharp | |
| Animation | motion | `motion/react`. |
| Dark mode | next-themes | Set up as the shadcn docs show. |
| Email | resend | |

## The structure worth keeping

- Write the structure worth keeping: the library's documented way, and the root cause fixed once in the shared code. Call library hooks and APIs directly, as their docs show. When that structure is only a little longer than the smallest fix, take it. When it is much bigger or reaches outside the ticket, stop and ask Franco, with both options side by side.
- Build what the ticket asks for. Options, settings and code "for later" wait until something needs them.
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
- ADRs are context, not law. When the work collides with one, stop and ask Franco.
- When a decision changes, the same commit deletes the old ADR (git keeps it), writes the new one and fixes every doc that repeats the old decision (`CODING_STANDARDS.md`, `GLOSSARY.md`, `docs/design-sources.md`). Code that still follows the old decision gets a ticket.

## Names and language

- Code uses the glossary's terms and avoids its "Avoid" words.
- Code, comments, test names, docs and commit messages are in English. Everything readers and staff see on screen is in Spanish, and pages are `lang="es"`.
- Commit messages say what changed for readers or staff.
