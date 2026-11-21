import { test, expect } from '@playwright/test'

test('Home page shows the Spanish placeholder', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sitio en construcción.')
})
