# React Bits Pro across the whole app

Supersedes ADR 0014. Both the public site and the admin start from React Bits Pro (#165, #170). It is our starting point and teacher, not a rule: the base of the design system and a place to learn composition patterns. We skip a block when it doesn't help.

- **How we use a block:** look in the React Bits Pro MCP first, then turn the block into our own component that takes its data from outside (each block is a finished example with its data built in), and keep its behaviour: Esc and focus in dialogs, the phone menu, paste in code boxes. The admin's first ones: the menu (`app-sidebar-1`), the login (`authentication-4` → `authentication-6`), the dialog frame (`app-dialog-1`) and the toast stack (`notifications-2`).
- **Its variables are ours** (`--rb-accent`, `--rb-radius`…), set in each side's `styles.css` within the picked look: square corners on the site (#89), look A's 8px corners and greys in the admin (#102).
- **The prototypes still decide the look** where they drew a screen. Something visibly different from a picked board gets a prototype round first.
- **Icons:** Hugeicons only (`@hugeicons/react` + `@hugeicons/core-free-icons`).
- **Light and dark:** the admin has both, through `next-themes` set up as in the shadcn docs (`attribute="class"`, `defaultTheme="system"`); staff pick Claro, Oscuro or Del sistema in the user menu, saved per browser. The site's look is its own (#157).
- shadcn stays only as the installer; we add a shadcn part only if a real gap shows up. No Radix, `sonner` or `input-otp`.

## Consequences

- Pieces are copied into our repo, so updates from React Bits Pro are manual and on purpose.
- Admin parts shared by several screens live in `src/components/admin/` (AdminLink, AdminPage, Dialog, Toasts, PhotoWindow…).
