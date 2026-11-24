---
status: superseded by ADR-0014
---

# The public site is built from shadcn pieces

The public site builds its screen pieces (buttons, cards, menus, pop-up windows) from shadcn/ui rather than drawing each one from scratch, so every page shares one consistent, accessible set. shadcn copies each piece into `src/components/ui/` as our own code, styled with the Tailwind the app already uses, so we can change anything without fighting a library. It sits on Base UI, shadcn's default since July 2026, so its current docs and examples match ours.

The admin is left alone: Payload draws it and has its own look.

## Consequences

- No setup ticket of its own. The first ticket that needs a shadcn piece sets shadcn up with its defaults (Base UI, plain neutral look), and later tickets add pieces with `shadcn add` as they need them.
- The site's own colors, fonts and logo are chosen later, when the first real page is designed, and go into the theme tokens in `styles.css`.
