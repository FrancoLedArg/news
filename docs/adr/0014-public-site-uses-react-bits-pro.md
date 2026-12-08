---
status: superseded by ADR-0019
---

# The public site is built from React Bits Pro

Supersedes ADR 0011. The public site builds its screen pieces and page sections from React Bits Pro, which we bought. It has ready components, UI blocks (whole sections like headers, card grids and footers) and its own theme. Like shadcn, it copies each piece into our repo as our own code, styled with Tailwind, so we can change anything.

React Bits Pro is delivered through the shadcn CLI, so shadcn stays as the install tool: `shadcn init` once, then `shadcn add @reactbits-pro/<piece>`. Plain pieces React Bits Pro doesn't have can still come from shadcn itself.

The look decided in #48 (look B with quiet colors) is dropped. The site's look now comes from React Bits Pro. The layout from the ads map stays: content plus a side column, and the banner under the menu (#46, #50).

The admin uses Payload's own look and parts (`@payloadcms/ui`), styled by our `custom.scss`. No shadcn or React Bits Pro there (#102).

## Consequences

- The first ticket that needs a piece sets up shadcn and adds both React Bits Pro registries (`@reactbits-pro`, `@reactbits-starter`) to `components.json`.
- Each install needs the license key in `.env` as `REACTBITS_LICENSE_KEY`, like the app's other secrets (`.env.example` lists it). It stays out of git (`.gitignore` already blocks `.env*`).
- The copied code is paid code. It is fine in this repo because the repo is private. Making the repo public would publish it.
- Colors, fonts and the logo still go into theme tokens in one place, so the owner can restyle the site later.
