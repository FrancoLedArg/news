import { expect, type Page } from '@playwright/test'

import { auth } from '../../src/lib/auth'
import type { Role } from '../../src/lib/auth/permissions'
import { addStaff } from '../../src/utils/db/staff'

/**
 * An address on the admin (ADR 0018) of the server Playwright started: `admin('/ingresar')`. Chromium sends
 * `*.localhost` to this computer by itself.
 */
export const admin = (path = '/') => `http://admin.localhost:${process.env.PORT || 3001}${path}`

/** A fresh login code, as if read from the email (ADR 0017). It replaces any code sent before. */
export const loginCode = (email: string) =>
  auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })

/** Adds a staff member (a guest unless `role` says otherwise). Call after emptyDatabase(). */
export const seedStaff = (role: Role = 'guest', more: { banned?: boolean } = {}) =>
  addStaff({
    name: role === 'admin' ? 'Lucía Paz' : 'Martín Ruiz',
    email: role === 'admin' ? 'lucia@botica.test' : 'martin@botica.test',
    role,
    ...more,
  })

/** Logs a staff member in through the login screen with the emailed code, and waits for the start screen. */
export async function login(page: Page, email: string) {
  await page.goto(admin('/ingresar'))
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByRole('heading', { name: 'Revise su correo' })).toBeVisible()
  // The first box takes the whole code, like a phone's autofill.
  await page.getByLabel('Cifra 1').fill(await loginCode(email))
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.waitForURL(admin('/'))
}
