# One file per image, uploaded through a route of its own

Replaces ADR 0028. When staff save a photo in the photo window, its file goes to a route handler of the admin, not to a server action: Next is made to take only small files in an action, and sends bigger ones to a route. The upload checks by itself who is asking and from where, as the posts' autosave does, and goes around the proxy, which cuts every body at 10 MB without saying so. A photo can weigh up to 15 MB.

sharp opens only JPEG, PNG and WebP, turns the photo the right way up, cuts it if staff chose to crop it, and keeps one WebP of at most 1200 pixels wide, quality 80, without the camera data, under a new random name on the server's disk. A photo of over 70 megapixels is refused, because the memory it takes grows with its pixels. That one file is all we keep: no sizes, no original (#168). Posts and blocks store the image's ID, never its path.

A file never changes, so Cloudflare and browsers keep it for a year, on both addresses. Next's image optimizer stays off: the CPU cost is paid once, at upload.

A crop is always optional. Each space has a shape (the cover and photos in the text 16:9, the banner 970 × 250, the phone banner 320 × 100, the side column 1 × slots). A photo that is not cropped is shown whole in the middle of its space, with a quiet grey around it on the site.

Nothing deletes an image when a post or block lets go of it. Every night a clean-up deletes each image older than 24 hours that nothing uses, row and file. It deletes only the files of the rows it removes: it never searches the folder. Every new field that points to an image joins its list of what is used, with a test.

## Considered Options

- **A clean-up that also searches the folder for files with no row.** Rejected: such a file is left only by a crash or a restored backup and harms nobody, while the search needed checks of its own against deleting photos in use.
- **A server action (ADR 0016).** Rejected: its body limit would have to go up to 15 MB for every action of the app, and Next's guide sends files above 1 MB to a route or to a storage service.
- **Several sizes made at upload (ADR 0005).** Rejected: more files to keep and clean up, and the site shows each image at about the same width anyway.
- **A focal point instead of a crop.** Rejected (#168): staff see exactly what stays, and to change a crop they upload again.
- **An owner on each image**, checked before it is sent or used, as Next's guide on uploads advises. Rejected: readers open the same files without a login, and an Administrador edits posts whose photos someone else uploaded, so who uploaded a photo does not decide who may use it. Instead, a post takes a photo only by its ID and its random file name together, so nobody reaches another draft's photo by counting.
- **A storage bucket.** Rejected: not needed at this size; images stay on the VPS disk with the backups (ADR 0001).

## Consequences

- Re-cropping means uploading the image again.
- A saved description cannot be changed without uploading the photo again.
- Browsers don't agree on turning a WebP stored on its side, so in some the crop can keep another part than the one staff saw. Cameras don't write such files.
- A file with no row stays on the disk for ever.
- Link previews use the same file (at most 1200 pixels wide), not a 1200 × 630 size.
- Whoever has a photo's address can open it, also while its post is a draft: the random name is all that hides it.
- A photo taken off the site can stay in Cloudflare and in browsers for up to a year.
- A field that points to an image but is left out of the "used" list loses its images at night.
