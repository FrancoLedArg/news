// The site's own address, for link previews and sharing. shortcut: falls back to localhost, set SITE_URL before launch.
export const siteUrl = new URL(process.env.SITE_URL || 'http://localhost:3000')
