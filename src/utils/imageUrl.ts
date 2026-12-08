/** The address the site shows an uploaded image at (`src/app/media/[file]/route.ts`). Safe in the browser. */
export const imageUrl = (image: { filename: string }) => `/media/${image.filename}`
