# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Readers** (_lectores_): adults of about 30 to 60 in Santiago del Estero, Argentina. Mostly on phones. They are anonymous: no accounts, no login. Many arrive from a link shared on WhatsApp, Instagram or Facebook.
- **Staff** (_redacción_): the team that writes posts and places blocks in the Payload admin. In practice it is mostly one person writing.
- **Advertisers**: local businesses that buy fixed space on the site. They don't use the site; they need their ad to be seen.

## Product Purpose

An online magazine from Santiago del Estero, in Spanish, paid for by ads. It is not a race to publish news first. It mixes news with things newspapers don't usually run: interviews with important people and long reads.

Success, in the client's order:

1. Readers finish the long reads and interviews.
2. Posts spread: readers share them.
3. It becomes the local reference for Santiago's politics and culture.

Ads pay the bills and need their place, but the client runs them because they have to. They come after the reading.

## Positioning

A local magazine with depth and a voice, made by one writer, at magazine pace. Fewer pieces, each worth reading to the end. The client likes Futurock, Cenital and El Destape, and wants something better: modern, with a magazine touch.

## Operating Context

- **Publishing pace:** low. Fewer than a few posts per day, often fewer. Home must look full and alive with only a handful of new posts in a week.
- Readers open one post from a shared link, often on a phone, and may never see Home first.
- Pages are cached and the same for every reader (ADR 0013). Blocks and readings refresh every 30 minutes.
- Staff place every block on the ads map in the admin.

## Capabilities and Constraints

- Spanish only.
- **One kind of post.** No "kind" field (Nota / Entrevista / Opinión) for now (#62).
- A post can be in several categories. Categories are dynamic and could reach 50 or more; staff set their order.
- **Ad locations** (see `GLOSSARY.md`): the banner under the menu (one block, ads and promos only) and the side column (a stack of square 300px slots). Fixed space, no rotation. A location with no block is not drawn.
- **Widgets:** weather (SMN) and dollar (DolarApi), side column only. They show the last good reading and say "no disponible" when it is too old.
- Built in Next.js with Payload v3. The public site's pieces come from React Bits Pro (ADR 0014). Colours, fonts and the logo live in theme tokens in one place, so the owner can restyle later.
- The admin is Payload's own look and stays that way.
- No reader accounts, no cookies, no cookie banner (ADR 0010).
- **Name and logo (#65):** the site is **BOTICA**, the client's pick, after the client's YouTube channel "La Botica". The logo is "BOTICA" in uppercase Archivo Black, paper-coloured on a solid ink box (the round 3 logo box); on dark backgrounds the colours swap. The favicon is a "B" in the same box. Reference: option A on https://claude.ai/artifact/GHQZiA5JtW9bDuDE6eQB6y. Kept "for now"; it may change.
- **Undecided:** the domain. `botica.com.ar` belongs to a pharmacy, and the client wants only the plain name, so the domain is solved later. A "Portada" (cover story) switch on posts is added only if the chosen design needs one (#62). Dark mode is out of scope unless a design round brings it up.

## Brand Commitments

- **Voice:** playful and provocative, with structure underneath. The tone of the client's Instagram posts about politics.
- **The 80s are a wink, not a costume.** The build stays modern: motion, layout and behaviour.
- The design must not feel conservative, even though readers are adults.
- The posts' photos bring the colour; the design should not add much more.
- The visual direction is chosen through prototype rounds: world D, "Rock and politics" (#63), option A (#64), polished in round 3 (#66, closed). Round 3 on the `design-prototypes` branch is the reference for the build; its fonts, colours, type roles and header pick are in #66's closing comment.
- The client's name references come from 70s–80s everyday Argentina, like the client's YouTube channel "La Botica". No Santiago folklore clichés.

## Evidence on Hand

- No real posts yet. All prototype content (`src/app/(prototipo)/prototipo/_proto/sample.ts` on the `design-prototypes` branch) is made up, with linked Unsplash photos.
- Sample categories, posts, ads, promos and widgets for testing: `scripts/seed.ts` (on the `seed-dev-data` branch, not yet on `main`).
- No testimonials, reader numbers, press or partners. Don't invent any.

## Product Principles

1. **Reading comes first.** Long reads and interviews must be a pleasure to finish on a phone.
2. **Made to be shared.** A post opened from WhatsApp must stand on its own and invite the next read.
3. **Few posts, never empty.** The design works with a handful of posts a week, not a daily flood.
4. **Ads belong, but don't lead.** They get a clear, honest place that fits the site, never above the reading.
5. **A voice, not a template.** Playful and provocative on top, clear structure underneath.

## Accessibility & Inclusion

- Required (#66): visible focus, full keyboard use, and reduced motion respected.
- Readers are 30 to 60 and mostly on phones, so text must be easy to read at phone sizes.
- No formal WCAG level has been set.
