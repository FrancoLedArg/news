# A post is a working copy, and each publish freezes a version

The `posts` row is the working copy: what staff last wrote, saved by the autosave. Each publish copies it into `post_versions`, a frozen copy with its own categories (`post_version_categories`) and cover image, and the post points to its published version. The site reads only that version, never the working copy (#229).

This keeps a guest's writing off the site until an Administrador publishes it: since #229 an Invitado sends posts to review instead of publishing (ADR 0024), and the autosave can't be allowed to reach readers. Unpublished changes are the working copy differing from the published version; "Publicar cambios" makes a new version, "Descartar" copies the published one back. Review (a feature after posts) adds a version at each send to review, which gives the reviewer a diff between two versions.

A post's address is made from its title at the first publish and then stays fixed; it lives on the post, not on its versions.

## Considered Options

- **The row is what the site shows, with a `draft` JSON column for unpublished changes** (the old app, #165): review would still need a versions table, so the same need would have two mechanisms.
- **Categories kept on the post only, not versioned**: a change of category would reach the site at once, without review.

## Consequences

- Every site query joins the published version.
- Categories are referenced from both `post_categories` and `post_version_categories`, by foreign keys without cascade. Deleting a category with "Pasar las notas a" moves the rows in both, old versions included.
- Every version's cover and the images in its text count as used for the nightly image clean-up (ADR 0028).
- Each publish stores a full copy of the text, a few KB. Versions are kept while the post exists, and go with it when it is deleted forever.
