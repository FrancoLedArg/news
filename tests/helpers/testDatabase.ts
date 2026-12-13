import { resetDatabase } from "../../scripts/database";

// Tests empty their database, so they never touch the one in .env: `news` becomes `news_test` or `news_e2e`.
export function testDatabaseUrl(url: string, suffix: "_test" | "_e2e") {
  const testUrl = new URL(url);
  // The configs that call this load again in each test worker, where the name already has its suffix.
  if (!testUrl.pathname.endsWith(suffix)) testUrl.pathname += suffix;
  return testUrl.toString();
}

export default async function resetTestDatabase() {
  await resetDatabase(process.env.DATABASE_URL!);
}
