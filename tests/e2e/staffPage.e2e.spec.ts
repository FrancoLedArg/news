import { test, expect } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

// The header of a staff member's page (#155, decisions in #152).
const stamp = Date.now()
const person = { name: `Persona e2e ${stamp}`, email: `e2e-person-${stamp}@example.com` }
const postTitle = `Nota encabezado e2e ${stamp}`
let personId: number
let postId: number

test.describe("A staff member's page header", () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    personId = (await payload.create({ collection: 'staff', data: person })).id
    postId = (
      await payload.create({ collection: 'posts', data: { title: postTitle }, draft: true })
    ).id
  })
  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'posts', where: { title: { equals: postTitle } } })
    await payload.delete({ collection: 'staff', where: { email: { equals: person.email } } })
    await cleanupTestStaff()
  })

  test('has no tab row: no Editar, no API', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${personId}`)
    await expect(page.locator('#field-name')).toHaveValue(person.name)
    // custom.scss hides the empty row; this fails if it comes back.
    await expect(page.locator('.doc-tabs')).toBeHidden()
    // The tabs themselves are gone (Editar by its condition, API by hideAPIURL), not only hidden by the CSS.
    await expect(page.locator('.doc-tabs__tabs > *')).toHaveCount(0)
  })

  test('"Volver a Staff" above the name, "Modificado hace …" under it, Guardar on its right', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${personId}`)
    const back = page.getByRole('link', { name: '← Volver a Staff' })
    const name = page.getByRole('heading', { level: 1, name: person.name })
    const modified = page.getByText(/^Modificado hace /)
    const save = page.getByRole('button', { name: 'Guardar' })
    await expect(modified).toHaveText('Modificado hace menos de un minuto')
    // Payload's own "Última modificación" and "Creado" are hidden by custom.scss: this fails if they come back.
    await expect(page.getByText('Última modificación')).toBeHidden()
    await expect(page.getByText(/^Creado/)).toBeHidden()

    const [b, n, m, s] = await Promise.all([back, name, modified, save].map((l) => l.boundingBox()))
    expect(b!.y + b!.height).toBeLessThanOrEqual(n!.y)
    expect(n!.y + n!.height).toBeLessThanOrEqual(m!.y)
    expect(s!.x).toBeGreaterThan(m!.x + m!.width)

    await back.click()
    await expect(page).toHaveURL(/\/admin\/collections\/staff(\?|$)/)
  })

  test('"Modificado hace …" starts at the left edge, under the name', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${personId}`)
    const name = await page.getByRole('heading', { level: 1, name: person.name }).boundingBox()
    const modified = await page.getByText(/^Modificado hace /).boundingBox()
    // custom.scss hides Payload's emptied meta box: if it comes back it takes the bar's left half and pushes this right.
    expect(Math.abs(modified!.x - name!.x)).toBeLessThanOrEqual(2)
  })

  test('no line between the name and its controls bar', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${personId}`)
    const name = page.getByRole('heading', { level: 1, name: person.name })
    // Payload draws the line as the header's ::after, which no role or text can find; custom.scss hides it.
    const line = await name.evaluate(
      (h1) => getComputedStyle(h1.closest('.doc-header')!, '::after').display,
    )
    expect(line).toBe('none')
  })

  test('2B: Guardar beside the name, no ⋮ menu, no bar line, no asterisks', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${personId}`)
    const name = await page.getByRole('heading', { level: 1, name: person.name }).boundingBox()
    const modified = await page.getByText(/^Modificado hace /).boundingBox()
    const save = await page.getByRole('button', { name: 'Guardar' }).boundingBox()
    // Centred on the block of the name and "Modificado", not sitting on the "Modificado" line.
    const middle = (name!.y + modified!.y + modified!.height) / 2
    expect(Math.abs(save!.y + save!.height / 2 - middle)).toBeLessThan(10)

    await expect(page.getByLabel('Nombre')).toBeVisible()
    // custom.scss hides these Payload parts; no role or text finds them, so they go by class.
    for (const part of ['.doc-controls__popup', '.doc-controls__divider', '.field-label .required'])
      await expect(page.locator(part).first()).toBeHidden()
  })

  test('a new person has the way back but no "Modificado" line', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/staff/create')
    await expect(page.getByRole('link', { name: '← Volver a Staff' })).toBeVisible()
    await expect(page.locator('#field-name')).toBeVisible()
    await expect(page.getByText(/^Modificado/)).toHaveCount(0)
  })

  test('the Staff list has no "Volver a Staff"', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/staff')
    await expect(page.getByRole('link', { name: person.name })).toBeVisible()
    await expect(page.getByRole('link', { name: '← Volver a Staff' })).toHaveCount(0)
  })

  test('Notas keeps its tabs, Versiones included', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${postId}`)
    const tabs = page.locator('.doc-tabs')
    await expect(tabs).toBeVisible()
    await expect(tabs.getByRole('link', { name: /Versiones/ })).toBeVisible()
  })
})
