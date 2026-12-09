# One file per image, cropped at upload only if staff choose

Supersedes ADR 0005. When staff save an image in the photo window, a server action (`src/actions/images.ts`) hands it to sharp (`saveImage` in `src/utils/db/images.ts`). sharp checks that the file really is a JPEG, PNG or WebP, turns it the right way up, cuts the crop box if staff chose Recortar, and keeps one WebP of at most 1200 pixels wide, quality 80, without the camera data, under a new random name in `media/`. That one file is all we keep: no sizes, no original (#168). Posts and blocks store the image's ID, never its path.

`src/app/media/[file]/route.ts` sends the files. A file never changes, so it is sent with `Cache-Control: immutable`, and Cloudflare and browsers keep it forever. Next.js's image optimizer stays off, as in ADR 0005: the CPU cost is paid once, at upload.

A crop is always optional. Each space has a shape (the cover and photos in the text 16:9, the banner 970 × 250, the phone banner 320 × 100, the side column 1 × slots). An image that is not cropped is shown whole in the middle of its space, with a quiet grey around it on the site.

Nothing deletes an image when a post or block lets go of it. A nightly clean-up (`/internal/clean-images`, called by the cron container at 4:00 in Argentina) deletes each image older than 24 hours that nothing uses, row and file, and old files in `media/` with no row. "Used" is the list in `usedImageIds` (`src/utils/db/images.ts`): every new field that points to an image joins it, with a test.

## Considered Options

- **Several sizes made at upload (ADR 0005)**: more files to keep and clean up, and the site shows each image at about the same width anyway.
- **A focal point instead of a crop**: dropped (#168). Staff see exactly what stays, and to change a crop they upload again.
- **A storage bucket**: not needed at this size; images stay on the VPS disk with the backups (ADR 0001).

## Consequences

- Re-cropping means uploading the image again.
- Link previews use the same file (at most 1200 pixels wide), not a 1200 × 630 size.
- A field that points to an image but is left out of the "used" list loses its images at night.
