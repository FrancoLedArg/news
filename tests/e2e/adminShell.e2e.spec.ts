import { expect, test } from '@playwright/test'

import { emptyDatabase } from '../helpers/db'
import { login, seedStaff } from '../helpers/login'

const menu = (page: import('@playwright/test').Page) =>
  page.getByRole('navigation', { name: 'Menú del panel' })

test.describe('The admin shell (#174)', () => {
  test.beforeEach(async () => {
    await emptyDatabase()
  })

  test('shows an admin every part of the menu, with Inicio as the first breadcrumb', async ({
    page,
  }) => {
    const { email } = await seedStaff('admin')
    await login(page, email)

    for (const link of [
      'Inicio',
      'Notas',
      'Categorías',
      'Publicidad',
      'Estadísticas',
      'Staff',
      'Datos del sitio',
    ])
      await expect(menu(page).getByRole('link', { name: link, exact: true })).toBeVisible()
    await expect(menu(page).getByRole('link', { name: 'Ver el sitio' })).toHaveAttribute(
      'target',
      '_blank',
    )
    await expect(page.getByRole('navigation', { name: 'Ruta' })).toHaveText('Inicio')
  })

  test('hides Publicidad, Datos del sitio and Staff from a guest', async ({ page }) => {
    const { email } = await seedStaff('guest')
    await login(page, email)

    await expect(menu(page).getByRole('link', { name: 'Notas' })).toBeVisible()
    await expect(menu(page).getByRole('link', { name: 'Estadísticas' })).toBeVisible()
    for (const link of ['Publicidad', 'Datos del sitio', 'Staff'])
      await expect(menu(page).getByRole('link', { name: link })).toHaveCount(0)
  })

  test('keeps the admin off the main address', async ({ page }) => {
    for (const path of ['/admin', '/admin/ingresar', '/api/auth/ok']) {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(404)
    }
    await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible()
  })

  test('closes the user menu on Tab', async ({ page }) => {
    const { email } = await seedStaff('admin')
    await login(page, email)

    await page.getByRole('button', { name: /Lucía Paz/ }).click()
    await expect(page.getByRole('menu')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('menu')).toHaveCount(0)
  })

  test('changes the theme from the user menu', async ({ page }) => {
    const { email } = await seedStaff('admin')
    await login(page, email)

    await page.getByRole('button', { name: /Lucía Paz/ }).click()
    await page.getByRole('menuitemradio', { name: 'Oscuro' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('opens the menu from ☰ on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const { email } = await seedStaff('admin')
    await login(page, email)

    await expect(menu(page)).toBeHidden()
    await page.getByRole('button', { name: 'Abrir menú' }).click()
    await expect(menu(page).getByRole('link', { name: 'Staff' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menu(page)).toBeHidden()
  })
})
