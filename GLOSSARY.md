# Glossary

An online newspaper for Santiago del Estero, Argentina. It is one publication, run by its own newsroom, written in Spanish and paid for by ads.

## People

**Reader** (_lector_):
Anyone who visits the public site. Readers are anonymous; they don't log in or have accounts.
_Avoid_: User, visitor, subscriber

**Staff** (_staff_ / _redacción_):
A person on the publication's team who logs in to the admin to produce or manage content. Only staff log in, by email code (ADR 0024). Each has one role, and an Acceso switch: off blocks the login. In the code and database a staff member is Better Auth's `user`.
_Avoid_: User, member, editor, writer

**Role** (_rol_):
What a staff member may do in the admin. **Administrador** (`admin`) can do everything, and reviews what guests send. **Invitado** (`guest`) writes posts and sends them to review instead of publishing them, edits to published posts included. A guest sees and edits only their own posts, and trashes only their drafts: unpublishing or trashing a published post is for an Administrador. A guest picks among existing categories, since only an Administrador creates them, and reads the statistics, but can't use Categorías, Publicidad, Datos del sitio or Staff. New staff are guests.
_Avoid_: Permission level, group, type

## Content

**Post** (_nota_):
A single piece of news written by staff. A post is a draft, in review or published.
_Avoid_: Article, story, news item

**Draft** (_borrador_):
A post that is saved but not visible to readers. Unpublishing a published post makes it a draft again; it keeps its address and its first publication date.
_Avoid_: Unpublished, pending

**Published** (_publicada_):
A post that is visible to readers.
_Avoid_: Live, public, active

**In review** (_en revisión_):
A post, or a published post's unpublished changes, that a guest sent for an Administrador to check. Any Administrador publishes it or sends it back to the guest. Readers don't see it.
_Avoid_: Pending, submitted, awaiting approval

**Unpublished changes** (_cambios sin publicar_):
Edits to a published post that readers don't see yet. They wait until staff publish them, or staff discard them and the post stays as it was published.
_Avoid_: Pending, draft version, revision

**Version** (_versión_):
A frozen copy of a post, with its categories and cover image, made each time it is published. Readers see the post's latest published version, while staff keep writing on the post itself.
_Avoid_: Revision, snapshot, history entry

**Trash** (_papelera_):
Where staff send the posts and blocks they delete. Nothing leaves it by itself: staff restore what is in it, or delete it forever, a few at a time or by emptying it. A restored post comes back as a draft. A guest's trash holds only their own posts, and none that was published when it was sent there.
_Avoid_: Bin, recycle bin, basura, deleted

**Summary** (_bajada_):
The short text under a post's title that tells the reader what the post is about.
_Avoid_: Excerpt, lead, subtitle, description

**Card** (_tarjeta_):
A part of a post's text with fields of its own instead of words written freely: a quote with who said it (_Cita_), a question (_Pregunta_), a link to a video or a social media post (_Video o red social_), or a photo with its caption (_Foto_). An incomplete card is saved, but the post can't be published until it is complete or taken out.
_Avoid_: Block, embed, widget, module

**Cover image** (_foto de portada_):
The image at the top of a post, with a caption. It also represents the post in lists and in link previews.
_Avoid_: Featured image, thumbnail, hero

**Author** (_autor_):
The staff member who created a post.
_Avoid_: Byline, writer, creator

**Category** (_categoría_):
A topic that groups posts, such as Política, Deportes or Policiales. A post can belong to several categories, all equal: none is its main one. Categories are listed newest first, unless staff pick oldest first or most posts first, and no two share an address.
_Avoid_: Section, tag, topic

**Address** (_dirección_):
Where a category's or a post's page lives on the site, made from its name or title without accents, capitals or symbols. A new name moves a category's address. A post's address is made at its first publish and never moves after.
_Avoid_: URL, link, permalink

**Old address** (_dirección anterior_):
An address a category had under an earlier name, which still leads to it. It is lost when another category takes that name, or when its category is deleted without passing its posts to another.
_Avoid_: Alias, previous link

## Advertising

**Location** (_ubicación_):
A fixed spot on the site's pages where blocks appear. There are two: the banner and the side column. A location with no block showing is not drawn.
_Avoid_: Ad slot, placement, zone, position, area

**Banner** (_banner_):
The location under the menu, on every page: one full-width block, seen first on phones too. It holds ads and promos, never widgets.
_Avoid_: Header ad, top slot, leaderboard

**Side column** (_columna lateral_):
The location beside the news on Home, category and post pages: a stack of slots, one slot wide. On phones it falls below the news.
_Avoid_: Sidebar, side panel, aside

**Slot** (_espacio_):
One square cell of the side column, the unit side space is sold in. A block there is one or more slots tall.
_Avoid_: Cell, unit, module, square

**Block** (_bloque_):
Anything staff place in a location: an ad, a promo or a widget. A block sits in one location and appears only when it is active and today is within its run dates, if it has them.
_Avoid_: Piece, item, module, element, content

**Ad** (_publicidad_):
A block the publication sold to a business: an image with a link. An ad always has run dates.
_Avoid_: Advert, banner, sponsor, campaign

**Promo** (_promoción propia_):
A block with the publication's own image and link, such as for its social media or an event.
_Avoid_: House banner, house ad, internal ad

**Widget** (_widget_):
A block that shows live information instead of an image, such as the weather or the dollar price. Widgets go only in the side column.
_Avoid_: Box, gadget, info box, module

**Widget check** (_chequeo_):
One call the timer makes to SMN (weather) or DolarApi (dollar), saved good or failed with its time. The good ones carry the numbers. Checks are kept, so the admin can show each source's health and outages.
_Avoid_: Ping, poll, log entry

**Reading** (_última lectura_):
The newest good widget check of a source: the numbers a widget shows, with the time they were read. Widgets show the reading, never a live call. Staff can see the readings in the admin but not edit them.
_Avoid_: Cache, snapshot, feed, live data

**Active** (_activa_):
Staff's on/off switch for a block, separate from its run dates.
_Avoid_: Live, enabled, published

**Run dates** (_vigencia_):
The days a block appears, from a start day to an end day. For an ad, the days it was paid for.
_Avoid_: Period, schedule, campaign dates, duration

**Ads map** (_mapa de publicidad_):
The admin page ("Publicidad") that draws the site's locations with their blocks, each as a text card with its state. The only place where staff create blocks in a location and change their order. A block never changes location. Eliminar sends a block to the Papelera.
_Avoid_: Layout editor, slot drawing, placement screen, builder

**Ad state** (_estado_):
What the ads map says about a block today (#111): En el sitio, Vence pronto (from 7 days before its last day; "Termina hoy" on it), Empieza pronto, Inactiva (switched off, whatever its dates), or Terminada (switched on and past its last day, kept as a record under "Terminadas"). The menu, the start screen and the map use this one rule; widgets never count.
_Avoid_: Status, expired, vencida

**Social links** (_redes_):
The publication's own pages on YouTube, Instagram and Facebook, at most one each, linked from the site. A network with no link is not shown. Staff set them in Datos del sitio.
_Avoid_: Socials, profiles, social media settings

## Statistics

**Visit** (_visita_):
One reader opening one page of the site. Staff see visit counts on the statistics page in the admin.
_Avoid_: View, hit, pageview, read
