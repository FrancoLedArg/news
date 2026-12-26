import type { Page } from "@playwright/test";

// Holds what the page sends until `answer` is called, as a slow connection does. What is sent after it goes straight through.
export async function holdRequests(page: Page, url: string, method: string) {
  let answer = () => {};
  const isAnswered = new Promise<void>((done) => (answer = done));
  let count = 0;
  await page.route(url, async (route) => {
    if (route.request().method() === method) {
      count++;
      await isAnswered;
    }
    await route.continue();
  });
  return { sent: () => count, answer };
}

export function holdActions(page: Page, path: string) {
  return holdRequests(page, `**${path}`, "POST");
}

export function holdSaves(page: Page) {
  return holdRequests(page, "**/api/posts/*", "PATCH");
}
