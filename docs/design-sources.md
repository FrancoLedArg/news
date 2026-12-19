# Design sources

Where the design and decisions for BOTICA live, piece by piece. The old app is at the git tag `old-app`; its code is not a model to copy.

Each grill issue holds its decisions in its last comments. An old decision is a starting point, not a rule: before a piece is rebuilt, Franco re-checks its decisions.

Artifact links open only for Franco; agents read them with `read_artifact`. When it answers "not found" (they belong to another claude.ai account), the reference is the old app's screen, read with `git show old-app:<path>`, and the final message says so.

## Build order

Decided in #219. The foundations come first: the app with its two groups and theme files, the admin on `admin.`, settings, PostgreSQL and Drizzle with an empty schema, Vitest and Playwright, `pnpm check` with its hook, and an empty `pnpm seed`. No login and no real screens.

Then one feature at a time (#214), each through its own grill, spec, tickets and build:

1. Login and the admin menu
2. Categories
3. Posts: list and Papelera, the writing page, editor and photo, in layers (images have no screen of their own); Vista previa moved to the site (#229)
   - 3b. Review: an Invitado's posts go to review, with comments and a diff (#251, split from #229)
4. The site: header and menu, Home, post page, category page, footer, 404
5. Ads: the admin map and the site's slots
6. Widgets: weather, dollar, Más leídas
7. Statistics
8. Staff and settings, with Datos del sitio
9. The admin start screen
10. Fixed pages, once the client sends their content (#101)

## Public site

| Piece                               | Grill / spec                                     | Artifacts                                                                                                                                                                                                                    |
| ----------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Brand, name, logo                   | #63, #65                                         | [Cuatro mundos de los 80](https://claude.ai/artifact/ANKtU52bcX2qKD5qTxwxM2), [Logo options](https://claude.ai/artifact/GHQZiA5JtW9bDuDE6eQB6y)                                                                              |
| Redesign direction                  | #85, spec #87                                    | [Post layouts](https://claude.ai/artifact/VQFBVondHQ8wMZzos4kRBW), [Redesign, round 1](https://claude.ai/artifact/GdGnpYSumTc9THkDJ8Nnjo)                                                                                    |
| Fonts                               | #88                                              | [Font usage](https://claude.ai/artifact/4aKMVbWbH3M6cwgS53Ci31)                                                                                                                                                              |
| Colours and marks                   | #89                                              | [Colores y marcas](https://claude.ai/artifact/44NSVr7oGip32kSFR7SguL)                                                                                                                                                        |
| Header and menu                     | #90                                              | [Header, three options](https://claude.ai/artifact/NxPhunr8qJqr3StdfQ7sae)                                                                                                                                                   |
| Posts on Home                       | #91                                              | [Home by age](https://claude.ai/artifact/D7GKbrouHNu7whMroBaSxH), [Home posts, decisions](https://claude.ai/artifact/QbAX6A7yBWmLZZY9VciMQG)                                                                                 |
| Post page                           | #92                                              | [Post page](https://claude.ai/artifact/C9q5gShKHnb8pTugUdBvto), [Post text parts](https://claude.ai/artifact/5PxDwWyoFGvVXLXbpDvWxX)                                                                                         |
| Side column, ads, widgets           | #93; widget reviews #98, #99, #100               | [Side column](https://claude.ai/artifact/SxhryspZzGu4KA2xtw3J63)                                                                                                                                                             |
| Category page, Más notas            | #94                                              | [Category page](https://claude.ai/artifact/UUGi8jehrkRKpXMPgLfcbZ)                                                                                                                                                           |
| Footer                              | #95                                              | [Footer](https://claude.ai/artifact/SMWYFs7LvTHSVjJcGe7VFi)                                                                                                                                                                  |
| Fixed pages and 404                 | #96; client picks asked in #101 (never answered) | [Fixed pages and 404](https://claude.ai/artifact/TiNbuh9c2gzX7TFuFNGyYu)                                                                                                                                                     |
| Ads and slots (before the redesign) | #46, #48, #50                                    | [Magazine Site Looks](https://claude.ai/artifact/SBsXAg556ArGgFBycvzZjV), [Ad placement options](https://claude.ai/artifact/MgovvogHkWnMpewarRcbv1), [Slot Locations Map](https://claude.ai/artifact/VWkbxNFktt5wQtp5fGyHQi) |

The old build of the redesign: spec #157, tickets #158–#163.

## Admin

| Piece                  | Grill / spec                       | Artifacts                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direction              | #86, build spec #127               |                                                                                                                                                                                                                                                                                                                                                                                    |
| Look and parts         | #102, #170; look #250              | [Tres looks (#250, picked: App UI default)](https://claude.ai/artifact/XpHFS8USFQ2VuBg2RWXuxU), written down in `docs/admin-design.md`; before it: [Admin looks](https://claude.ai/artifact/8tcGsfzFbm13zynTj5AXgR), [React Bits Pro blocks](https://claude.ai/artifact/5nXzFKD4TU3hXxkEeBh1gr)                                                                                    |
| Menu and login         | #103, #167, #227                   | [Admin menu and login](https://claude.ai/artifact/3ipzDmYvTEGusr7F5zTC3F)                                                                                                                                                                                                                                                                                                          |
| Start screen           | #104                               | [Admin start screen](https://claude.ai/artifact/EKnDV76A9jWHND93dF34pz)                                                                                                                                                                                                                                                                                                            |
| Post list and Papelera | #105                               | [Post list](https://claude.ai/artifact/7MUw8owt9q7i6Ppj6q6u8z)                                                                                                                                                                                                                                                                                                                     |
| Post form              | #106                               | [Post form](https://claude.ai/artifact/2QJhetDS7eTswSRJVohgT2), [Post form, last round](https://claude.ai/artifact/Lm8QoAKsSJx1xcDUm1T74Q)                                                                                                                                                                                                                                         |
| Text editor            | #107, #119, #120, #121, #122, #169 | [Text editor](https://claude.ai/artifact/Cp8yUwPkhUK4N8XFdT9766), [Links in the text](https://claude.ai/artifact/7Z6qhmfU1cpdhB8F4S9qcj), [Cita y Pregunta](https://claude.ai/artifact/PLsjDUQdUHrDLC1j4zJNKA)                                                                                                                                                                     |
| Vista previa           | #108                               | [Vista previa options](https://claude.ai/artifact/QvUZHJTpGJQ9nxnoT48JCx), [Preview flow](https://claude.ai/artifact/DUCTfZdoELnxz1zRP3Rtij)                                                                                                                                                                                                                                       |
| Images                 | #109, #168                         | [Images screens](https://claude.ai/artifact/L2f6Mq4jMkVGhdpCbMXJj1), [Photo window, 3 options](https://claude.ai/artifact/HorxQriAvRGrTzJFcnS5nE)                                                                                                                                                                                                                                  |
| Categories             | #110; #246; #247                   | [Categories](https://claude.ai/artifact/CN8KjQuPZWUQmMRLHDy6AE); the screens picked in #247 ([round 3](https://claude.ai/artifact/UyRZFK9asa115AEv6hjuUu)): a list with search, order and pages, creating in a dialog, a category's page with Resumen and Configuración tabs, which switch on the client and leave the URL as it is. The admin's lists and pages follow this shape |
| Ads                    | #111                               | [Ads screen](https://claude.ai/artifact/6GE2S5kuRaLgz2zKCixjJ6)                                                                                                                                                                                                                                                                                                                    |
| Statistics             | #112                               | [Statistics page](https://claude.ai/artifact/AAFnpHSj38jMH5danZ8gxH)                                                                                                                                                                                                                                                                                                               |
| Staff and settings     | #113, #152, #153                   | [Staff and settings](https://claude.ai/artifact/Unoe4L13Nxs7qv5MKTbHd9), [Staff page options](https://claude.ai/artifact/PWBmf2A1HpStMJ75DuKMKE)                                                                                                                                                                                                                                   |

## Platform and stack

| Topic                      | Issues                | Artifacts                                                           |
| -------------------------- | --------------------- | ------------------------------------------------------------------- |
| Leaving Payload, the stack | #164, #165, spec #172 |                                                                     |
| Data layer and schema      | #166                  | [Database draft](https://claude.ai/artifact/462xmAfMZCWDEUEtMnUjZ5) |
| Login and access           | #167                  |                                                                     |
| Images and uploads         | #168                  |                                                                     |
| Editor on Lexical          | #169                  |                                                                     |
| Build order, tests, docs   | #171                  |                                                                     |
| Forms                      | #188, #209            |                                                                     |
| Code quality               | #84, #190, #196, #207 |                                                                     |
| Launch                     | #185                  |                                                                     |

## Data

Each feature's grill decides its tables' columns, starting from the [database draft](https://claude.ai/artifact/462xmAfMZCWDEUEtMnUjZ5) of #166 (#217). The tables each feature owns:

- Login and staff: Better Auth's `user`, `session`, `account`, `verification`, in their own schema file written by its CLI (ADR 0024).
- Categories: `categories`, `category_old_slugs`.
- Posts: `posts`, `post_categories`, `post_versions`, `post_version_categories` (ADR 0026).
- Images: `images`.
- Ads: `blocks`.
- Footer: `social_links`.
- Widgets: `widget_checks`, unless cache lifetimes make it unneeded (ADR 0022).
- Statistics: `reader_post_counts` and the site totals (ADR 0010).

## ADRs

In force: 0010, 0016, 0022, 0023, 0024, 0025, 0026. The superseded ones (0001–0009, 0011–0015, 0018, 0019) were removed; they are at the tag `old-app`. 0020 was replaced by 0023, 0017 by 0024 and 0021 by 0025; they stay in git history.

Hosting, for the launch (outside the rewrite map): ADR 0015 at `old-app` kept ADR 0001's setup, one Docker Compose stack (the app, PostgreSQL, Caddy and the cron timer) on one DonWeb VPS behind Cloudflare, images on the VPS disk, built on GitHub Actions, backups by DonWeb, errors to Sentry. Migrations run in a Docker Compose `pre_start` step before the app starts (#217); that step needs an image with `drizzle-kit`, the schema and the migrations, because Next's standalone image has none of them. CI is decided with the launch (#218): checks run only on this computer until then; at the launch, add GitHub Actions with Dependabot so security updates of Next and React arrive already checked.

## Not linked from any issue

Possibly BOTICA, not checked: [Admin review: Notas](https://claude.ai/artifact/Ja7g7aStJ7Hx1vXAWqFMFH), [News Portal Blueprint](https://claude.ai/artifact/2LBjkEaGZR9vmYjoAPsULm), [Tipografías para las Tapas](https://claude.ai/artifact/3YSu7q9K41RfdFPzNbKjBS).
