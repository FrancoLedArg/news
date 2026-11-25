import type { CollectionConfig } from 'payload'

import { refreshSite } from '../lib/refreshSite'

const webp = { format: 'webp', options: { quality: 80 } } as const

// Sizes are made once at upload and pages serve them as-is; the original is never shown (ADR 0005).
export const Images: CollectionConfig = {
  slug: 'images',
  labels: { singular: 'Imagen', plural: 'Imágenes' },
  // Readers' browsers load the files; only staff list or look up images (some belong to unpublished posts).
  access: { read: ({ req, isReadingStaticFile }) => Boolean(isReadingStaticFile || req.user) },
  upload: {
    // Stored on disk (ADR 0001); /media is ignored by git.
    staticDir: 'media',
    // No SVG: it can carry scripts that would run on the site's own domain.
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    // Re-encodes the original too, which drops camera data such as where the photo was taken.
    formatOptions: webp,
    // Staff set the focal point in "Editar imagen"; the fixed crops below are cut around it.
    focalPoint: true,
    adminThumbnail: 'card',
    imageSizes: [
      { name: 'card', width: 640, height: 360, formatOptions: webp },
      // Keeps the photo's shape. Smaller uploads get no large size and are served as uploaded.
      { name: 'large', width: 1200, formatOptions: webp },
      // Side column blocks: the column is about 300px wide, so twice that for sharp phone and retina screens.
      { name: 'side', width: 600, formatOptions: webp },
      // The fixed crops of post photos (#68): Home's lead card 16/10, second card 4/5, small cards 3/2, list
      // thumbnails square. Twice the widest place they show, for sharp retina screens.
      { name: 'wide', width: 1600, height: 1000, formatOptions: webp },
      { name: 'portrait', width: 960, height: 1200, formatOptions: webp },
      { name: 'landscape', width: 1200, height: 800, formatOptions: webp },
      { name: 'square', width: 400, height: 400, formatOptions: webp },
      // Shapes that change with the screen (the cover, the post page photo) use this one uncropped,
      // with the focal point as their CSS object-position.
      { name: 'full', width: 2000, formatOptions: webp },
      // Link previews (WhatsApp, Facebook) want exactly 1200×630, so small uploads are enlarged.
      {
        name: 'linkPreview',
        width: 1200,
        height: 630,
        withoutEnlargement: false,
        formatOptions: webp,
      },
    ],
  },
  admin: { group: 'Contenido' },
  fields: [
    {
      name: 'alt',
      label: 'Descripción (para quien no puede ver la imagen)',
      type: 'text',
      required: true,
    },
  ],
  // Cached pages point at image files; a replaced or deleted image must not leave them stale.
  hooks: { afterChange: [refreshSite], afterDelete: [refreshSite] },
}
