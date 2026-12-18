# The stack

Replaces ADR 0021, which replaced 0015 and 0019; only the admin's look changed (#250). BOTICA is one Next.js app with server actions, on PostgreSQL through Drizzle, with Better Auth for the staff login and Lexical for the post editor. We own this code instead of fitting a CMS's admin (Payload, which we left in #164): more work up front, less fighting later. Forms use React Hook Form, saving through next-safe-action actions with its React Hook Form adapter, and zod checks every input. Hugeicons are the only icons.

The two sides of the app use UI tools for different reasons:

- **Admin: shadcn/ui on Base UI as the design system**, wearing React Bits Pro App UI's `default` style. Staff screens are built only from its components, so a screen reads as a list of known parts (field, dialog, table) that Franco can judge quickly, and focus, keyboard and Esc come from Base UI rather than our own code. A missing part is built from the same bases and joins the system. App UI is our pre-made design, not our code: its look (colours, type, radii, shadows, control sizes) lives in the admin's theme file and our components' variants, and each new screen takes an App UI block as its layout reference, built with our components.
- **Public site: our own JSX with Tailwind**, plus React Bits Pro's animated components where the site wants motion. They are kept apart, as React Bits Pro ships them, and changed in that one place when they must be. The site's interactive controls (the phone menu, dialogs) use shadcn's Base UI bases with the site's own look.

## Considered Options

- **React Bits Pro across the whole app (ADR 0019).** Rejected: its blocks are standalone JSX with their data built in and no accessible base, so every admin screen became one-off code that was hard to read, and focus and keyboard handling were written by hand.
- **App UI blocks installed as they come.** Rejected: each block is one file on UI SDK (in beta) with its own copy of the button and input styles, its own state and fixed greys, so every screen would carry its own design system and none of our forms (React Hook Form, next-safe-action, the shared fields).
- **Look A, shadcn tidied to our own neutral greys (ADR 0021).** Replaced: a plain theme with no reference behind it; App UI gives every screen a finished, consistent look to follow.
- **App UI's `sorbet` style** (warm, roomy, mint, pills; App UI makes it for consumer apps). Franco picked `default`, precise and monochrome, over it and over look A on a prototype of the categories screens.
- **Only shadcn/ui, also on the site.** Rejected: the site needs more motion and a look of its own than a design system gives.
- **Forms on React 19 alone** (`useActionState` and zod, no form library). Rejected: each form would rebuild field errors, dirty state and the login check by hand.
- **A third-party agent skill for React Hook Form.** Rejected: none knows the next-safe-action adapter, and some contradict the docs. Context7 serves the current docs.
- **Prisma instead of Drizzle.** Rejected: a heavier client and its own schema language.
- **A separate admin app.** Rejected: two deploys and code shared across packages.
