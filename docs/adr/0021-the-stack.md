# The stack

Replaces ADR 0015 and ADR 0019. BOTICA is one Next.js app with server actions, on PostgreSQL through Drizzle, with Better Auth for the staff login and Lexical for the post editor. We own this code instead of fitting a CMS's admin (Payload, which we left in #164): more work up front, less fighting later. Forms use React Hook Form, saving through next-safe-action actions with its React Hook Form adapter, and zod checks every input. Hugeicons are the only icons.

The two sides of the app use UI tools for different reasons:

- **Admin: shadcn/ui on Base UI as the design system**, styled to look A. Staff screens are built only from its components, so a screen reads as a list of known parts (field, dialog, table) that Franco can judge quickly, and focus, keyboard and Esc come from Base UI rather than our own code. A missing part is built from the same bases and joins the system.
- **Public site: our own JSX with Tailwind**, plus React Bits Pro's animated components where the site wants motion. They are kept apart, as React Bits Pro ships them, and changed in that one place when they must be. The site's interactive controls (the phone menu, dialogs) use shadcn's Base UI bases with the site's own look.

## Considered Options

- **React Bits Pro across the whole app (ADR 0019).** Rejected: its blocks are standalone JSX with their data built in and no accessible base, so every admin screen became one-off code that was hard to read, and focus and keyboard handling were written by hand.
- **Only shadcn/ui, also on the site.** Rejected: the site needs more motion and a look of its own than a design system gives.
- **Forms on React 19 alone** (`useActionState` and zod, no form library). Rejected: each form would rebuild field errors, dirty state and the login check by hand.
- **A third-party agent skill for React Hook Form.** Rejected: none knows the next-safe-action adapter, and some contradict the docs. Context7 serves the current docs.
- **Prisma instead of Drizzle.** Rejected: a heavier client and its own schema language.
- **A separate admin app.** Rejected: two deploys and code shared across packages.
