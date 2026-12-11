import { expect, test } from '@playwright/test'

import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

test.describe('Mi cuenta (#181)', () => {
  test.beforeEach(async () => {
    await emptyDatabase()
  })

  test('lets a guest change their own name and email, with no Acceso or Eliminar', async ({
    page,
  }) => {
    const { email } = await seedStaff('guest')
    await login(page, email)

    await page.getByRole('button', { name: /Martín Ruiz/ }).click()
    await page.getByRole('menuitem', { name: 'Mi cuenta' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeVisible()
    await expect(page.getByLabel('Nombre')).toHaveValue('Martín Ruiz')
    await expect(page.getByLabel('Correo')).toHaveValue('martin@botica.test')
    await expect(page.getByRole('region', { name: 'Acceso al panel' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Eliminar persona' })).toHaveCount(0)

    await page.getByLabel('Nombre').fill('Martín R.')
    await page.getByLabel('Correo').fill('martin.r@botica.test')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('region', { name: 'Avisos' })).toContainText('Cambios guardados.')

    // The user menu shows the new name and email.
    await expect(
      page.getByRole('button', { name: /Martín R\. martin\.r@botica\.test/ }),
    ).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Correo')).toHaveValue('martin.r@botica.test')
  })

  test('keeps the page and the typed text when Guardar fails offline', async ({ page }) => {
    const { email } = await seedStaff('admin')
    await login(page, email)
    await page.goto(admin('/account'))

    await page.getByLabel('Nombre').fill('Sin red')
    await page.context().setOffline(true)
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('region', { name: 'Avisos' })).toContainText(
      'No se pudo guardar. Intente de nuevo.',
    )
    await expect(page.getByLabel('Nombre')).toHaveValue('Sin red')
  })

  test('keeps text typed during a slow save, and trims a trailing space with no leave box', async ({
    page,
  }) => {
    const { email } = await seedStaff('admin')
    await login(page, email)
    await page.goto(admin('/account'))
    await page.route('**/account', async (route) => {
      if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 1500))
      await route.fallback()
    })

    const name = page.getByLabel('Nombre')
    await name.fill('Lucía')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await name.press('End')
    await page.keyboard.type(' Paz')
    await expect(page.getByRole('region', { name: 'Avisos' })).toContainText('Cambios guardados.')
    await expect(name).toHaveValue('Lucía Paz')
    // The text typed during the save is not saved yet, so leaving asks.
    await page
      .getByRole('navigation', { name: 'Ruta' })
      .getByRole('link', { name: 'Inicio' })
      .click()
    await expect(page.getByRole('alertdialog', { name: /Hay cambios sin guardar/ })).toBeVisible()
    await page.getByRole('button', { name: 'Quedarse' }).click()

    await name.fill('Lucía Paz ')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(name).toHaveValue('Lucía Paz')
    await page
      .getByRole('navigation', { name: 'Ruta' })
      .getByRole('link', { name: 'Inicio' })
      .click()
    await expect(page).toHaveURL(admin('/'))
  })

  test('refuses a bad email', async ({ page }) => {
    const { email } = await seedStaff('admin')
    await login(page, email)
    await page.goto(admin('/account'))

    await page.getByLabel('Correo').fill('lucia')
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(page.getByText('Escriba un correo válido, como nombre@ejemplo.com.')).toBeVisible()
  })
})
