import { test, expect } from '@playwright/test'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

// Payload's "Crear nuevo" pill; custom.scss hides it on the Staff list only (#154).
const pill = '.list-create-new-doc__create-new-button'

test.describe('Staff list header', () => {
  test.beforeAll(seedTestStaff)
  test.afterAll(cleanupTestStaff)

  test('Nuevo Staff, on the title line, opens the new-person page; the pill is gone', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/staff')
    await expect(page.getByText('Las personas que pueden entrar al panel.')).toBeVisible()
    const button = page.getByRole('link', { name: 'Nuevo Staff' })
    await expect(button).toHaveAttribute('href', '/admin/collections/staff/create')
    await expect(page.locator(pill)).toBeHidden()

    const title = await page.getByRole('heading', { level: 1, name: 'Staff' }).boundingBox()
    const box = await button.boundingBox()
    expect(Math.abs(box!.y + box!.height / 2 - (title!.y + title!.height / 2))).toBeLessThan(12)

    await button.click()
    await expect(page).toHaveURL(/\/admin\/collections\/staff\/create$/)
  })

  test('other lists keep the pill', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/categories')
    await expect(page.locator(pill)).toBeVisible()
  })

  test('1A: only the search box, no Columnas, Filtros, row checkboxes, sort arrows or "Por página"', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    // custom.scss hides each of these on the Staff list only: each check fails if it comes back.
    const hidden = [
      page.getByRole('checkbox').first(),
      page.getByRole('button', { name: /^Ordenar por .* Ascendente$/ }).first(),
      page.getByText(/^Por página/),
      page.getByRole('button', { name: 'Columnas' }),
      page.getByRole('button', { name: 'Filtros' }),
    ]
    await page.goto('/admin/collections/staff')
    await expect(page.getByRole('textbox', { name: 'Buscar por Nombre' })).toBeVisible()
    for (const part of hidden) await expect(part).toBeHidden()
  })

  test('the breadcrumb starts with the BOTICA mark, linking to Inicio', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/staff')
    await expect(page.locator('.step-nav').getByRole('link', { name: 'Inicio' })).toHaveAttribute(
      'href',
      '/admin',
    )
  })
})
