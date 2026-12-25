# DESIGN.md: the admin

The admin's look: React Bits Pro App UI in its `default` style, carried into our shadcn components. Taken from the class constants every App UI block repeats (Forms 2, Data Table 2, App Shell 11, Alert Dialog 2, Navbar 15, Notifications 8). The public site has its own look and is not covered here.

`src/app/(admin)/admin/styles.css` holds these tokens, light and dark; the `cva` variants in `src/components/ui/` hold the recipes.

## Overview

Precise and monochrome. White frames with hairline borders on a white canvas, one ink colour, red only for danger. Controls are small (32px) and quiet; depth comes from a 1px shadow under controls and a soft drop shadow under popups only. Type stays between weights 400 and 500.

## Colors

The neutral ramp is Tailwind's (`neutral-50` #fafafa, `neutral-100` #f5f5f5, `neutral-900` #171717, `neutral-950` #0a0a0a). Text and lines are the ink at an alpha, so they read the same on every surface. Roles without a shadcn variable have their own: text 2 is `foreground-soft`, rule `rule`, pressed and selected fills `pressed` and `selected`, danger border and wash `destructive-edge` and `destructive-wash`, and `backdrop`; text 3 is shadcn's `muted-foreground`, the hover fill its `accent`.

| Role                        | Light                 | Dark                  |
| --------------------------- | --------------------- | --------------------- |
| Canvas (page)               | #ffffff               | #0a0a0a               |
| Frame (card, menu, dialog)  | #ffffff               | #171717               |
| Grey frame (sidebar, strip) | #fafafa               | #171717               |
| Ink (text 1)                | #171717               | #f5f5f5               |
| Text 2 (descriptions)       | ink at 80%            | ink at 80%            |
| Text 3 (hints, heads)       | ink at 66%            | ink at 66%            |
| Disabled text               | ink at 40%            | ink at 40%            |
| Accent (primary, focus)     | #171717, text #ffffff | #ffffff, text #171717 |
| Frame border                | ink at 10%            | ink at 14%            |
| Control border              | ink at 12%            | ink at 14%            |
| Control border, hover       | ink at 32%            | ink at 32%            |
| Rule (rows, separators)     | ink at 8%             | ink at 8%             |
| Hover fill                  | ink at 5%             | ink at 5%             |
| Pressed fill                | ink at 8%             | ink at 8%             |
| Selected fill               | ink at 9%             | ink at 9%             |
| Danger text                 | oklch(51% 0.18 26)    | oklch(76% 0.14 26)    |
| Danger border               | oklch(60% 0.236 26)   | oklch(65.2% 0.219 26) |
| Danger wash (menu item)     | oklch(94.5% 0.027 26) | oklch(29% 0.06 26)    |
| Backdrop                    | #171717 at 25%        | #0a0a0a at 60%        |

## Typography

No family of its own: the system sans (`system-ui`). Sizes are px; weight 450 is the "medium" of controls and titles.

| Token      | Size / line | Weight | Tracking | Used for                                        |
| ---------- | ----------- | ------ | -------- | ----------------------------------------------- |
| heading-lg | 32 / 40     | 500    | -0.025em | A list page's title (ours, from the posts list) |
| title      | 28 / 34     | 500    | -0.02em  | A post's title on its summary, and its figures  |
| heading-md | 24 / 32     | 500    | -0.02em  | Page title (ours; App UI blocks stop at sm)     |
| heading-sm | 20 / 24     | 450    | -0.015em | Section title                                   |
| heading-xs | 16 / 20     | 450    | -0.015em | Card, dialog and empty-state titles             |
| label      | 14 / 16     | 450    | 0        | Buttons, field labels, menu and nav items       |
| label-sm   | 12 / 16     | 450    | 0        | Extra-small buttons, counts                     |
| body       | 14 / 20     | 400    | 0        | Table cells, running text                       |
| body-sm    | 13 / 18     | 400    | 0        | Descriptions, hints, errors, pagination info    |
| caption    | 12 / 16     | 400    | 0        | Table heads, group labels, counts (tabular)     |

## Shapes

App UI derives its rungs from one knob, `--rb-radius` 10px. The admin pins the three values it gives:

| Rung | Value | Used for                                           |
| ---- | ----- | -------------------------------------------------- |
| xs   | 4px   | Checkboxes, badges                                 |
| sm   | 6px   | Buttons, inputs, menu items, nav items, page links |
| lg   | 10px  | Frames: cards, tables, menus, dialogs, toasts      |

## Elevation

| Tier            | Light                                                                                                                                                                               | Dark                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Control         | `0 1px 2px -1px rgb(0 0 0 / 0.12)`                                                                                                                                                  | same at 0.36              |
| Control pressed | `inset 0 1px 2px rgb(0 0 0 / 0.12)`                                                                                                                                                 | same at 0.4               |
| Popup           | `0 12px 24px -12px rgb(0 0 0 / 0.2)`                                                                                                                                                | same at 0.6               |
| Primary         | `inset 0 2px 0 -1px rgb(255 255 255 / 0.2), inset 0 -2px 0 -1px rgb(0 0 0 / 0.3), inset 0 0 0 1px <accent 88% black>, 0 1px 1px rgb(0 0 0 / 0.22), 0 2px 5px -2px rgb(0 0 0 / 0.3)` | outer two at 0.66 and 0.9 |
| Primary pressed | `inset 0 0 0 1px <accent 88% black>, inset 0 1px 2px rgb(0 0 0 / 0.42)`                                                                                                             | same                      |

Frames (cards, tables) have no shadow: a hairline border only.

## Components

- **Primary button**: accent fill as a top-to-bottom gradient (accent mixed 84% with white, to 94% with black), the primary shadow, brightness 110% on hover, pressed shadow when pressed. Disabled: 40% opacity, no shadow.
- **Secondary button** (the `outline` variant; shadcn's `secondary` variant is a 5% ink fill App UI has no recipe for): frame fill, control border and shadow; on hover the border goes to 32% and a 3% ink wash covers the fill; pressed shadow when pressed.
- **Ghost button**: no fill; hover fill on hover, pressed fill when pressed, selected fill when on.
- **Danger button**: like the secondary one, with the danger border and danger text; the border turns to danger text colour on hover.
- **Sizes**: md 32px (padding 16px, gap 8px), sm 28px (12px), xs 24px (8px, label-sm type); icon buttons 32px and 28px square.
- **Field**: 32px, frame fill, control border and shadow, padding 12px. Hover: border at 32%. Focus: accent border plus a 3px ring of ink at 8%. Invalid: danger border. Disabled: border at 8%, text at 40%, no shadow. Read-only: no border, hover fill. Textarea: 76px to 256px, padding 8px 12px, label type on a 20px line, no resize handle.
- **Label** label type; **hint** body-sm in text 3; **error** body-sm in danger text.
- **Frame (card)**: radius lg, frame border, frame fill, no shadow; title heading-xs, description body-sm in text 2; padding 20px.
- **Table**: head 32px in caption type, text 3; rows 40px in body type; rules between rows; hover fill on hover, selected fill when selected; first and last cells padded 16px.
- **Menu**: frame with radius lg, popup shadow, 4px padding; items 32px min, radius sm, gap 8px, label type, icons in text 2, hover fill when highlighted; danger items in danger text on the danger wash; separators are rules; group labels in caption type, text 3.
- **Dialog**: frame with radius lg and popup shadow over the backdrop; title heading-xs, description body in text 2; footer 44px min on the grey frame, buttons at the end.
- **Toast**: frame with radius lg and popup shadow; title label type, description body-sm in text 2.
- **Sidebar**: grey frame with a rule on its inner edge; nav items 32px, radius sm, label type in text 2; hover fill and ink on hover, selected fill and ink on the current page; group labels in caption type.
- **Breadcrumb**: label type in text 2, links ink on hover; current page in ink; separators in text 3.
- **Pagination**: page links 32px; the current one has the selected fill and a 32% border.
- **Tabs (line)**: a rule across the whole width, 40px tall; tabs in label type, text 3, ink when hovered or selected; the selected one has a 2px ink line on the rule.
- **Checkbox**: 16px, radius xs, control border and shadow on the frame fill; checked: accent fill with its text colour and a tick.
- **Badge**: 20px tall, radius xs, label-sm type with tabular figures, accent fill.
- **Choice list** (toggle group, one pick): rows 32px, radius sm, label type in text 2; hover fill and ink on hover; the chosen one has the selected fill, ink, and a tick at its end.
- **Segmented choice** (toggle group, `segmented`): a 32px strip of 5% ink with 2px inside; the chosen one is a frame-filled 28px piece with the control shadow (`neutral-700` in dark). Switched off, its texts are the disabled ones.
- **Facts box**: a frame with a border and no fill, five equal columns (two on a phone), each a name in caption type, text 3, over its value in label type, cut with "…".
- **Statistics card**: a grey frame with 4px inside, holding a canvas card with a rule border: the figures side by side on top, a rule, and the chart filling the rest. Without numbers, a dash in text 3 for each figure and one line in the chart's place.
- **Slider**: a 4px track of 10% ink, filled with the accent up to a 14px round handle in the frame fill, with the control border and shadow.
- **Filters panel**: a popover frame (radius lg, popup shadow) split into columns by rules, each column headed by a group label in caption type, text 3; on a phone the columns stack and the panel takes the screen's width. Footer 44px on the grey frame: a ghost sm button at the start, a body-sm hint in text 3 at the end. While a filter is on, the button that opens it has the selected fill, a 32% border and a badge with the count.
- **Post state**: an 8px dot before the word, in body type: a ring at 50% ink for Borrador, filled ink for Publicada, half filled with an ink ring for Con cambios.
- **Photo**: whole in a 16:9 frame on the `muted` fill, radius sm in a list (64px wide, 80px on a phone) and md with a frame border in a form, where its sm secondary buttons sit 12px from the bottom right corner.
- **Photo button**: where a form has no photo, a 160px dashed frame, its border at 20% and at 40% on hover, with the image icon over a label in text 3.
- **Photo window**: a dialog 672px wide. Empty: a 16:9 dashed drop area. With a file: its name and size, a 16:10 stage in `neutral-900` with the space's 16:9 frame outlined 2px in it (near-black, white in dark), its shape written in a corner. Cropping, the photo moves under that frame, and what is cut off is under a haze (60% white, 60% black in dark); under the stage, the zoom's slider between − and +. Whole, 8px checkers where the photo leaves the frame empty. With a file it hangs from its top, so what appears under the zoom never moves its buttons.
- **Warning line**: danger border and wash, body-sm in danger text, with the alert icon. It never blocks.
- **Empty cover**: a 16:9 frame with a dashed frame border and the image icon in text 3, where a post has no photo.
- **Writing field**: the label and its count ("55 / 80", body-sm in text 3) on one line above the control; over the limit the count is in danger text. A long text grows with what is written and never scrolls inside.
- **Text editor**: a field frame that grows with the text, on a 24px line. Its toolbar is the top of the frame, on the grey frame with a rule under it, and sticks under the page's bars: ghost sm words, 28px ghost icons with a tooltip, 20px rules between groups; a format that is on has the selected fill. On a phone the words become icons and the row scrolls sideways.
- **Card in the text**: a block on the grey frame with a rule border (radius md, 12px inside, 16px above and below): its icon and name in label-sm, text 3, a ghost button to remove it at the end, then its fields, with no visible labels. A field left empty or wrong gets its line, and the whole card the danger border. Selected as a whole, it has the field focus.
- **Link window**: a popup of 320px, radius md, padding 12px, hung from the start of its link; sm buttons, the danger one at the start.
- **Category chip**: 24px, radius xs, frame border and fill, label-sm type, with a 12px cross that removes it; "Agregar" is an xs secondary button after the last one.
- **Picker** (combobox): a popup frame with a 36px search on top and a rule under it, items as in a menu, and an action at the foot after another rule.
- **Select field**: a field with the chosen name and a chevron at its end; it opens the picker, as wide as the field. Nothing chosen: a hint in text 3.
- **Focus**: actions get a 2px outline in the accent, 2px outside (inside for nav items and page links). Fields use the field focus above.
- **Motion**: 120ms, `cubic-bezier(0.2, 0, 0, 1)`; buttons shrink to 98% when pressed (60ms), and not at all with reduced motion.

## Do's and Don'ts

- Do keep one ink: no colour besides the danger red.
- Don't put a shadow on a frame; only popups (menus, dialogs, toasts) float.
- Don't fill a danger button red; it is outlined.
- Don't go above weight 500, nor below 12px.
- Don't add a radius outside the three rungs.

## Known gaps

- App UI blocks have no page title; heading-md is ours, set on the prototype picked in #250.
- App UI's dark sidebar is a frame (`neutral-900`); its light one is white. The admin keeps the grey frame (`neutral-50`) in light, as on the picked prototype.
- App UI frame titles are label type (14/16); the picked prototype set card titles in heading-xs (16/20), and the admin keeps that.
- App UI's dialog is a grey shell holding a white inset card; the admin's is a white frame with a grey footer strip, as shadcn's dialog is built.
- shadcn's pill radius (`rounded-4xl`) is pinned to lg, so no part leaves the three rungs.
- On phones, fields keep 16px text so iOS doesn't zoom in on focus.
