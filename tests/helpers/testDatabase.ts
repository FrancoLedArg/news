/**
 * Tests empty their database, so they never use the one in `.env` itself: `news` becomes `news_test` (and
 * `news_checks` becomes `news_checks_test`). The app, the migrations and the seed create it when it is missing.
 */
export function switchToTestDatabase() {
  const url = new URL(process.env.DATABASE_URL!)
  if (!url.pathname.endsWith('_test')) url.pathname += '_test'
  process.env.DATABASE_URL = url.toString()
}
