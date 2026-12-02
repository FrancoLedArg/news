import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { getPayloadAuth } from 'payload-auth/better-auth'
import config from '../../src/payload.config.js'

type CodeApi = {
  createVerificationOTP: (a: { body: { email: string; type: 'sign-in' } }) => Promise<string>
}

/**
 * A fresh login code, as if read from the email (ADR 0009). It replaces any code sent before.
 */
export async function loginCode(email: string): Promise<string> {
  const payload = await getPayloadAuth(config)
  return (payload.betterAuth.api as unknown as CodeApi).createVerificationOTP({
    body: { email, type: 'sign-in' },
  })
}

/**
 * Logs a staff member into the admin through the login page, with the emailed code.
 */
export async function login({
  page,
  user,
}: {
  page: Page
  user: { email: string }
}): Promise<void> {
  await page.goto('/admin/login')

  await page.fill('#field-email', user.email)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByRole('heading', { name: 'Revise su correo' })).toBeVisible()
  await page.getByLabel('Código de 6 cifras').fill(await loginCode(user.email))
  await page.getByRole('button', { name: 'Ingresar' }).click()

  await page.waitForURL(/\/admin$/)
  await expect(page.locator('span[title="Dashboard"]').first()).toBeVisible()
}
