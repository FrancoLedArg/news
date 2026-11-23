import { test, expect } from '@playwright/test'

test('Home page is in Spanish and lists the news instead of "Próximamente"', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Últimas notas')
  await expect(page.getByText('Próximamente')).toHaveCount(0)
})
