# Coding standards

How a ticket is built and how code is written here. Decisions and their reasons are in `docs/adr/`, the domain's words in `GLOSSARY.md`. The stack (#213), the code layout and tests (#215) and the automated checks (#218) are still being decided; each adds its section here when it closes.

## Building a ticket

1. Read the ticket, its parent spec, `GLOSSARY.md` and the ADRs it touches.
2. Design before code. In the session, before writing any code, set out the change: the parts it touches, the documented way of each library it uses (read for the pinned version), one alternative and why you did not pick it, and every new piece it adds (function, hook, component, state, effect, ref, context). Judge that design against this file, and keep a new piece only when something in the ticket needs it and no library already does the job.
3. Work test first with the `tdd` skill. Logic and data rules: a failing test first. Screens: a Playwright test for each acceptance criterion a person checks in the browser. A trivial change (a text, a style) needs no test.
4. Review before saving, in this order, and fix what each step finds:
   1. The checks pass.
   2. `/code-review` against the ticket.
   3. React code: a subagent with a fresh context reads every rule file of `vercel-react-best-practices` and `vercel-composition-patterns` and reports each rule as a finding, passes or not relevant.
   4. Changes to logins, stored data, user input, dependencies or secrets: `/security-review`.
5. Save the work as `AGENTS.md` says. The final message lists what you checked, what you did not check, and every place the work differs from the ticket or your design, with the reason.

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
