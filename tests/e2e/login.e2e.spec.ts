import { expect, test } from '@playwright/test'

import { emptyDatabase } from '../helpers/db'
import { admin, login, loginCode, seedStaff } from '../helpers/login'

test.describe('The login (/ingresar, ADR 0017)', () => {
  test.beforeEach(async () => {
    await emptyDatabase()
  })

  test('logs in with the emailed code and opens the start screen', async ({ page }) => {
    const { email } = await seedStaff('admin')

    await login(page, email)

    await expect(page.getByRole('heading', { name: 'Hola, Lucía', level: 1 })).toBeVisible()
  })

  test('logs in with the emailed link, and the code leaves the address bar', async ({ page }) => {
    const { email } = await seedStaff()
    const code = await loginCode(email)

    await page.goto(admin(`/ingresar#${new URLSearchParams({ email, code })}`))

    await page.waitForURL(admin('/'))
    await expect(page.getByRole('heading', { name: 'Hola, Martín', level: 1 })).toBeVisible()
  })

  test('shows the same screen to an unknown and to a blocked address', async ({ page }) => {
    await seedStaff('guest', { banned: true })

    for (const email of ['nadie@botica.test', 'martin@botica.test']) {
      await page.goto(admin('/ingresar'))
      await page.getByLabel('Correo electrónico').fill(email)
      await page.getByRole('button', { name: 'Enviar enlace' }).click()
      await expect(page.getByRole('heading', { name: 'Revise su correo' })).toBeVisible()
      await expect(page.getByText(email)).toBeVisible()
    }
  })

  test('links the email error to its field', async ({ page }) => {
    await page.goto(admin('/ingresar'))
    await page.getByLabel('Correo electrónico').fill('lucia')
    await page.getByRole('button', { name: 'Enviar enlace' }).click()

    await expect(page.getByLabel('Correo electrónico')).toHaveAccessibleDescription(
      'Escriba un correo válido, como nombre@ejemplo.com.',
    )
  })

  test('refuses a blocked person even with a valid code', async ({ page }) => {
    const { email } = await seedStaff('guest', { banned: true })
    const code = await loginCode(email)

    await page.goto(admin(`/ingresar#${new URLSearchParams({ email, code })}`))

    await expect(page.getByText('Esta cuenta no tiene acceso al panel.')).toBeVisible()
    await expect(page).toHaveURL(admin('/ingresar'))
  })

  test('refuses a wrong code', async ({ page }) => {
    const { email } = await seedStaff()
    await loginCode(email)

    await page.goto(admin(`/ingresar#${new URLSearchParams({ email, code: '000000' })}`))

    await expect(page.getByText('El código no sirve o ya venció. Pida otro.')).toBeVisible()
  })

  test('a typed wrong code shows the error; a pasted good one fills the boxes and logs in', async ({
    page,
  }) => {
    const { email } = await seedStaff()
    await page.goto(admin('/ingresar'))
    await page.getByLabel('Correo electrónico').fill(email)
    await page.getByRole('button', { name: 'Enviar enlace' }).click()
    await page.getByLabel('Cifra 1').fill('000000')
    await page.getByRole('button', { name: 'Ingresar' }).click()
    const refused = page.getByText('El código no sirve o ya venció. Pida otro.')
    await expect(refused).toBeVisible()

    const code = await loginCode(email)
    await page.getByLabel('Cifra 3').evaluate((box, text) => {
      const data = new DataTransfer()
      data.setData('text', text)
      box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
    }, code)
    for (const [i, digit] of [...code].entries())
      await expect(page.getByLabel(`Cifra ${i + 1}`)).toHaveValue(digit)
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(refused).toBeHidden()
    await page.waitForURL(admin('/'))
  })

  test('sends a logged-out visit to the login', async ({ page }) => {
    await page.goto(admin('/'))

    await expect(page).toHaveURL(admin('/ingresar'))
    await expect(page.getByRole('heading', { name: 'Ingresar al panel' })).toBeVisible()
  })

  test('stays on the admin when ?redirect= points to another site', async ({ page }) => {
    const { email } = await seedStaff()

    for (const redirect of ['https://evil.example', '//evil.example']) {
      const code = await loginCode(email)
      await page.goto(
        admin(
          `/ingresar?${new URLSearchParams({ redirect })}#${new URLSearchParams({ email, code })}`,
        ),
      )
      await page.waitForURL(admin('/'))
      await page.context().clearCookies()
    }
    expect(new URL(page.url()).host).toBe(new URL(admin()).host)
  })

  test('Salir ends the login', async ({ page }) => {
    const { email } = await seedStaff()
    await login(page, email)

    await page.getByRole('button', { name: /Martín Ruiz/ }).click()
    await page.getByRole('menuitem', { name: 'Salir' }).click()

    await expect(page).toHaveURL(admin('/ingresar'))
    await page.goto(admin('/'))
    await expect(page).toHaveURL(admin('/ingresar'))
  })
})
