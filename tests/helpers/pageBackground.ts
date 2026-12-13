import type { Page } from "@playwright/test";

// The page's colour is painted on <body>, which has no role to find it by.
export function pageBackground(page: Page) {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}
