import { test, expect, type Page } from '@playwright/test'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

const menu = (page: Page) => page.getByRole('navigation', { name: 'Menú del panel' })

test.describe('Admin menu', () => {
  test.beforeAll(seedTestStaff)
  test.afterAll(cleanupTestStaff)

  test('on a small laptop it stays open, with its links in order', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await login({ page, user: testStaff })

    const links = menu(page).getByRole('link')
    await expect(links.first()).toBeVisible()
    await expect(links).toHaveText([
      'Inicio',
      'Ver el sitio',
      /^Notas/,
      'Categorías',
      /^Publicidad/,
      'Estadísticas',
      'Staff',
      'Datos del sitio',
    ])
    await expect(links.first()).toHaveAttribute('aria-current', 'page')
    await expect(menu(page).getByRole('link', { name: 'Ver el sitio' })).toHaveAttribute(
      'target',
      '_blank',
    )

    await menu(page).getByRole('link', { name: 'Categorías' }).click()
    await expect(page).toHaveURL(/\/admin\/collections\/categories/)
    await expect(menu(page).getByRole('link', { name: 'Categorías' })).toBeVisible()
  })

  test('your name opens Mi cuenta and Cerrar sesión, which logs you out', async ({ page }) => {
    await login({ page, user: testStaff })
    await menu(page)
      .getByRole('button', { name: new RegExp(testStaff.name) })
      .click()
    await expect(page.getByRole('link', { name: 'Mi cuenta' })).toBeVisible()
    await page.getByRole('link', { name: 'Cerrar sesión' }).click()
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test('on a phone it opens from the ☰ button and closes after a link', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await login({ page, user: testStaff })
    // A closed menu is only see-through and inert, so check Payload's open class.
    const panel = page.locator('aside.nav')
    await expect(panel).not.toHaveClass(/nav--nav-open/)

    await page.locator('.app-header__mobile-nav-toggler').click()
    await expect(panel).toHaveClass(/nav--nav-open/)
    await menu(page)
      .getByRole('link', { name: /^Notas/ })
      .click()
    await expect(page).toHaveURL(/\/admin\/collections\/posts/)
    await expect(panel).not.toHaveClass(/nav--nav-open/)
  })
})
