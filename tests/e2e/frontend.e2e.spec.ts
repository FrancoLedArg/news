import { test, expect } from '@playwright/test'

test('Home page is in Spanish and lists the news instead of "Próximamente"', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  // The cover's title, or "Todavía no hay notas." on an empty site.
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect(page.getByText('Próximamente')).toHaveCount(0)
})

test('an address that matches nothing gets a Spanish 404 with a link to Home', async ({ page }) => {
  const response = await page.goto('/no-existe-esta-direccion')
  expect(response?.status()).toBe(404)
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible()
  await page.getByRole('link', { name: 'Volver a la portada' }).click()
  await expect(page).toHaveURL('/')
})
