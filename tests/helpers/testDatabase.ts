/**
 * Tests empty their database, so they never use the one in `.env` itself: `news` becomes `news_test` for Vitest and
 * `news_e2e` for Playwright (`news_checks` becomes `news_checks_test`…), so a run of one never wipes the other's rows.
 * The app, the migrations and the seed create it when it is missing.
 */
export function switchToTestDatabase(suffix: '_test' | '_e2e' = '_test') {
  const url = new URL(process.env.DATABASE_URL!)
  if (!url.pathname.endsWith(suffix)) url.pathname += suffix
  process.env.DATABASE_URL = url.toString()
}
