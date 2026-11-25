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
    adminThumbnail: 'card',
    imageSizes: [
      { name: 'card', width: 640, height: 360, formatOptions: webp },
      // Keeps the photo's shape. Smaller uploads get no large size and are served as uploaded.
      { name: 'large', width: 1200, formatOptions: webp },
      // Side column blocks: the column is about 300px wide, so twice that for sharp phone and retina screens.
      { name: 'side', width: 600, formatOptions: webp },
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
