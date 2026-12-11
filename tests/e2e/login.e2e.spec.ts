import { expect, test } from '@playwright/test'

import { emptyDatabase } from '../helpers/db'
import { admin, linkTo, login, loginCode, openCodeStep, seedStaff } from '../helpers/login'

test.describe('The login (/login, ADR 0017)', () => {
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

    await page.goto(linkTo(email, code))

    await page.waitForURL(admin('/'))
    await expect(page.getByRole('heading', { name: 'Hola, Martín', level: 1 })).toBeVisible()
  })

  test('the emailed link shows "Ingresando…", not the email form, while it logs in', async ({
    page,
  }) => {
    const { email } = await seedStaff()
    const code = await loginCode(email)
    let answer = () => {}
    const answered = new Promise<void>((resolve) => (answer = resolve))
    await page.route('**/api/auth/sign-in/email-otp', async (route) => {
      await answered
      await route.continue()
    })

    await page.goto(linkTo(email, code))

    await expect(page.getByRole('heading', { name: 'Ingresando…' })).toBeVisible()
    await expect(page.getByLabel('Correo electrónico')).toHaveCount(0)
    expect(page.url()).toBe(admin('/login'))
    answer()
    await page.waitForURL(admin('/'))
  })

  test('a link without its code opens the email step', async ({ page }) => {
    await page.goto(admin('/login?link'))

    await expect(page.getByRole('heading', { name: 'Ingresar al panel' })).toBeVisible()
    await expect(page).toHaveURL(admin('/login'))
  })

  test('a logged-in person who opens a link uses its code up, and it leaves the address bar', async ({
    page,
    browser,
  }) => {
    const { email } = await seedStaff()
    await login(page, email)
    const code = await loginCode(email)

    await page.goto(linkTo(email, code))

    await page.waitForURL((url) => url.pathname === '/')
    await expect(page).toHaveURL(admin('/'))
    const stranger = await browser.newPage()
    await stranger.goto(linkTo(email, code))
    await expect(stranger.getByText('El código no sirve o ya venció. Pida otro.')).toBeVisible()
    await stranger.close()
  })

  test('shows the same screen to an unknown and to a blocked address', async ({ page }) => {
    await seedStaff('guest', { banned: true })

    for (const email of ['nadie@botica.test', 'martin@botica.test']) {
      await page.goto(admin('/login'))
      await page.getByLabel('Correo electrónico').fill(email)
      await page.getByRole('button', { name: 'Enviar enlace' }).click()
      await expect(page.getByRole('heading', { name: 'Revise su correo' })).toBeVisible()
      await expect(page.getByText(email)).toBeVisible()
    }
  })

  test('links the email error to its field', async ({ page }) => {
    await page.goto(admin('/login'))
    await page.getByLabel('Correo electrónico').fill('lucia')
    await page.getByRole('button', { name: 'Enviar enlace' }).click()

    await expect(page.getByLabel('Correo electrónico')).toHaveAccessibleDescription(
      'Escriba un correo válido, como nombre@ejemplo.com.',
    )
  })

  test('refuses a blocked person even with a valid code', async ({ page }) => {
    const { email } = await seedStaff('guest', { banned: true })
    const code = await loginCode(email)

    await page.goto(linkTo(email, code))

    await expect(page.getByText('Esta cuenta no tiene acceso al panel.')).toBeVisible()
    await expect(page).toHaveURL(admin('/login'))
  })

  test('refuses a wrong code', async ({ page }) => {
    const { email } = await seedStaff()
    await loginCode(email)

    await page.goto(linkTo(email, '000000'))

    await expect(page.getByText('El código no sirve o ya venció. Pida otro.')).toBeVisible()
  })

  test('a typed wrong code shows the error; a pasted good one fills the boxes and logs in', async ({
    page,
  }) => {
    const { email } = await seedStaff()
    await page.goto(admin('/login'))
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

  test('a code that used up its tries asks for a new one', async ({ page }) => {
    const { email } = await seedStaff()
    await openCodeStep(page, email)

    // Better Auth takes 3 wrong tries per code; the 4th finds it used up.
    for (let i = 0; i < 4; i++) {
      await page.getByLabel('Cifra 1').fill('000000')
      await Promise.all([
        page.waitForResponse('**/api/auth/sign-in/email-otp'),
        page.getByRole('button', { name: 'Ingresar' }).click(),
      ])
    }

    await expect(page.getByText('Demasiados intentos. Pida otro código.')).toBeVisible()
  })

  test('Enter pressed twice fast sends one request, on both steps', async ({ page }) => {
    const { email } = await seedStaff()
    const sent: string[] = []
    await page.route('**/api/auth/**', async (route) => {
      sent.push(new URL(route.request().url()).pathname)
      await new Promise((r) => setTimeout(r, 500))
      await route.continue()
    })

    await page.goto(admin('/login'))
    await page.getByLabel('Correo electrónico').fill(email)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Revise su correo' })).toBeVisible()
    expect(sent.filter((path) => path.endsWith('/send-verification-otp'))).toHaveLength(1)

    await page.getByLabel('Cifra 1').fill('000000')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await expect(page.getByText('El código no sirve o ya venció. Pida otro.')).toBeVisible()
    expect(sent.filter((path) => path.endsWith('/sign-in/email-otp'))).toHaveLength(1)
  })

  test('says the connection failed, on every step, when the login can’t reach the server', async ({
    page,
  }) => {
    const { email } = await seedStaff()
    const offline = page.getByText('Sin conexión. Intente de nuevo.')
    const cut = () => page.route('**/api/auth/**', (route) => route.abort())
    const restore = () => page.unroute('**/api/auth/**')

    // The email step.
    await page.goto(admin('/login'))
    await page.getByLabel('Correo electrónico').fill(email)
    await cut()
    await page.getByRole('button', { name: 'Enviar enlace' }).click()
    await expect(offline).toBeVisible()

    // The code step.
    await restore()
    await page.getByRole('button', { name: 'Enviar enlace' }).click()
    await expect(page.getByRole('heading', { name: 'Revise su correo' })).toBeVisible()
    await cut()
    await page.getByLabel('Cifra 1').fill('000000')
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(offline).toBeVisible()

    // The emailed link: it opens the code step with the line, and "Enviar otro código" at once.
    await page.goto(linkTo(email, '123456'))
    await expect(offline).toBeVisible()

    // "Enviar otro código": the line, and the button comes back.
    await page.getByRole('button', { name: 'Enviar otro código' }).click()
    await expect(offline).toBeVisible()
    await expect(page.getByRole('button', { name: 'Enviar otro código' })).toBeVisible()
  })

  test('a code box can be corrected: typing in front of its digit, Delete, and cut', async ({
    page,
  }) => {
    const { email } = await seedStaff()
    await openCodeStep(page, email)
    const box3 = page.getByLabel('Cifra 3')
    const boxes = () =>
      page
        .getByRole('textbox', { name: /^Cifra/ })
        .evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value).join(''))
    const refill = async () => {
      await page.getByLabel('Cifra 1').fill('123456')
      await expect.poll(boxes).toBe('123456')
    }

    // Clicking the left half of the box puts the caret before its digit.
    await refill()
    await box3.click({ position: { x: 2, y: 10 } })
    await page.keyboard.type('7')
    await expect.poll(boxes).toBe('127456')

    await box3.click({ position: { x: 2, y: 10 } })
    await page.keyboard.press('Delete')
    await expect.poll(boxes).toBe('12456')

    await refill()
    await box3.selectText()
    await page.keyboard.press('Delete')
    await expect.poll(boxes).toBe('12456')

    await refill()
    await box3.selectText()
    await page.keyboard.press('ControlOrMeta+X')
    await expect.poll(boxes).toBe('12456')
  })

  test('focus stays on what the person types after a refusal and after "Enviar otro código"', async ({
    page,
  }) => {
    const { email } = await seedStaff()

    // A refused email send (the server fails) puts focus back in the email field.
    await page.goto(admin('/login'))
    await page.getByLabel('Correo electrónico').fill(email)
    await page.route('**/api/auth/email-otp/send-verification-otp', (route) =>
      route.fulfill({ status: 500, json: { message: 'Error' } }),
    )
    await page.getByRole('button', { name: 'Enviar enlace' }).click()
    await expect(
      page.getByText('No se pudo enviar. Revise el correo e intente de nuevo.'),
    ).toBeVisible()
    await expect(page.getByLabel('Correo electrónico')).toBeFocused()
    await page.unroute('**/api/auth/email-otp/send-verification-otp')

    // A refused code, sent with Enter or with the button, puts focus back in the first box.
    await page.getByRole('button', { name: 'Enviar enlace' }).click()
    await page.getByLabel('Cifra 1').fill('000000')
    await page.keyboard.press('Enter')
    await expect(page.getByText('El código no sirve o ya venció. Pida otro.')).toBeVisible()
    await expect(page.getByLabel('Cifra 1')).toBeFocused()
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page.getByText('El código no sirve o ya venció. Pida otro.')).toBeVisible()
    await expect(page.getByLabel('Cifra 1')).toBeFocused()

    // "Enviar otro código" (shown at once when a refused link opened the step) moves focus to the first box.
    await page.goto(linkTo(email, '000000'))
    await page.getByRole('button', { name: 'Enviar otro código' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByText(/Enviar otro código en/)).toBeVisible()
    await expect(page.getByLabel('Cifra 1')).toBeFocused()
  })

  test('sends a logged-out visit to the login', async ({ page }) => {
    await page.goto(admin('/'))

    await expect(page).toHaveURL(admin('/login'))
    await expect(page.getByRole('heading', { name: 'Ingresar al panel' })).toBeVisible()
  })

  test('stays on the admin when ?redirect= points to another site', async ({ page }) => {
    const { email } = await seedStaff()

    for (const redirect of ['https://evil.example', '//evil.example']) {
      const code = await loginCode(email)
      await page.goto(
        admin(
          `/login?${new URLSearchParams({ redirect })}#${new URLSearchParams({ email, code })}`,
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

    await expect(page).toHaveURL(admin('/login'))
    await page.goto(admin('/'))
    await expect(page).toHaveURL(admin('/login'))
  })
})
