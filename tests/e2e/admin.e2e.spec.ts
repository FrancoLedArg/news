import { test, expect } from '@playwright/test'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

test.describe('Admin', () => {
  test.beforeAll(seedTestStaff)
  test.afterAll(cleanupTestStaff)

  test('shows the login page', async ({ page }) => {
    await page.goto('/admin/login')
    await expect(page.locator('#field-email')).toBeVisible()
    await expect(page.locator('#field-password')).toBeVisible()
  })

  test('staff can log in and stay logged in after a reload', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.reload()
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.locator('span[title="Dashboard"]').first()).toBeVisible()
  })
})
