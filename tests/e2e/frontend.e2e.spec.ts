import { test, expect } from '@playwright/test'

test('Home page tells readers the news is coming soon', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Próximamente: las noticias de tu ciudad.',
  )
})
