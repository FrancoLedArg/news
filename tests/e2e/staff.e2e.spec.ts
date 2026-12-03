import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

const stamp = Date.now()
const writer = { name: `Con notas e2e ${stamp}`, email: `e2e-writer-${stamp}@example.com` }
const idle = { name: `Sin notas e2e ${stamp}`, email: `e2e-idle-${stamp}@example.com` }
const guest = { name: `Invitada e2e ${stamp}`, email: `e2e-guest-${stamp}@example.com` }
const newcomer = { name: `Nueva e2e ${stamp}`, email: `e2e-new-${stamp}@example.com` }
const postTitle = `Nota staff e2e ${stamp}`
let writerId: number
let idleId: number
let guestId: number

/** Sets the guest's Acceso and name as saved, then opens their page. */
async function openGuest(page: Page, access: boolean) {
  const payload = await getPayload({ config })
  await payload.update({ collection: 'staff', id: guestId, data: { ...guest, access } })
  await page.goto(`/admin/collections/staff/${guestId}`)
}

const savedGuest = async () =>
  (await getPayload({ config })).findByID({ collection: 'staff', id: guestId })

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'posts', where: { title: { equals: postTitle } } })
  await payload.delete({
    collection: 'staff',
    where: { email: { in: [writer.email, idle.email, guest.email, newcomer.email] } },
  })
}

test.describe('Staff', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    writerId = (await payload.create({ collection: 'staff', data: writer })).id
    idleId = (await payload.create({ collection: 'staff', data: idle })).id
    guestId = (await payload.create({ collection: 'staff', data: guest })).id
    await payload.create({
      collection: 'posts',
      data: { title: postTitle },
      draft: true,
      user: { collection: 'staff', id: writerId } as never,
    })
  })
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('the list shows Nombre, Correo and Acceso', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/staff')
    const table = page.locator('.table')
    for (const column of ['Nombre', 'Correo', 'Acceso']) {
      await expect(table.getByRole('columnheader', { name: column })).toBeVisible()
    }
    await expect(table.getByRole('row').filter({ hasText: writer.email })).toContainText('Sí')
  })

  test('Quitar acceso asks first, and confirming locks them out', async ({ page, browser }) => {
    const theirs = await (await browser.newContext()).newPage()
    await login({ page: theirs, user: guest })
    await login({ page, user: testStaff })
    await openGuest(page, true)
    const card = page.locator('.staff-card', { hasText: 'Acceso al panel' })
    const dialog = page.locator('.confirmation-modal')

    await card.getByRole('button', { name: 'Quitar acceso' }).click()
    await expect(dialog).toContainText(`¿Quitar el acceso a ${guest.name}?`)
    await expect(dialog).toContainText('Su sesión se cierra y no puede volver a entrar al panel.')
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    await expect(dialog).toHaveCount(0)
    expect((await savedGuest()).access).toBe(true)

    await card.getByRole('button', { name: 'Quitar acceso' }).click()
    await dialog.getByRole('button', { name: 'Quitar acceso' }).click()
    await expect(card.getByRole('button', { name: 'Devolver acceso' })).toBeVisible()
    expect((await savedGuest()).access).toBe(false)
    // The form holds the new value: nothing is left to save.
    await expect(page.locator('#action-save')).toBeDisabled()

    await theirs.goto('/admin')
    await expect(theirs).toHaveURL(/\/admin\/login/)
  })

  test('Quitar acceso leaves an unsaved Nombre unsaved', async ({ page }) => {
    await login({ page, user: testStaff })
    await openGuest(page, true)
    await page.locator('#field-name').fill(`${guest.name} cambiado`)
    await page.locator('.staff-card').getByRole('button', { name: 'Quitar acceso' }).click()
    await page.locator('.confirmation-modal').getByRole('button', { name: 'Quitar acceso' }).click()
    await expect(page.getByRole('button', { name: 'Devolver acceso' })).toBeVisible()
    const saved = await savedGuest()
    expect(saved.access).toBe(false)
    expect(saved.name).toBe(guest.name)
  })

  test('Guardar after Quitar acceso keeps Acceso off', async ({ page }) => {
    await login({ page, user: testStaff })
    await openGuest(page, true)
    await page.locator('.staff-card').getByRole('button', { name: 'Quitar acceso' }).click()
    await page.locator('.confirmation-modal').getByRole('button', { name: 'Quitar acceso' }).click()
    await expect(page.getByRole('button', { name: 'Devolver acceso' })).toBeVisible()
    await page.locator('#field-name').fill(`${guest.name} guardado`)
    await page.locator('#action-save').click()
    await expect.poll(async () => (await savedGuest()).name).toBe(`${guest.name} guardado`)
    expect((await savedGuest()).access).toBe(false)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Devolver acceso' })).toBeVisible()
  })

  test('Devolver acceso gives it back at once, with no dialog', async ({ page }) => {
    await login({ page, user: testStaff })
    await openGuest(page, false)
    await page.getByRole('button', { name: 'Devolver acceso' }).click()
    await expect(page.getByRole('button', { name: 'Quitar acceso' })).toBeVisible()
    await expect(page.locator('.confirmation-modal')).toHaveCount(0)
    expect((await savedGuest()).access).toBe(true)
    await expect(page.locator('#action-save')).toBeDisabled()
  })

  test('Eliminar is greyed out, with the reason, for someone with posts', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${writerId}`)
    await expect(page.getByRole('button', { name: 'Eliminar' })).toBeDisabled()
    await expect(
      page.getByText('Tiene 1 nota con su firma. Para quitarle la entrada, quite su acceso.'),
    ).toBeVisible()
  })

  test('Eliminar asks first, then deletes someone with no posts', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${idleId}`)
    await page.getByRole('button', { name: 'Eliminar' }).click()
    await page.locator('#confirm-action').click()
    await expect(page).toHaveURL(/\/admin\/collections\/staff(\?|$)/)
    await expect(page.getByText(idle.email)).toHaveCount(0)
  })

  test('Mi cuenta and your own page have no cards', async ({ page }) => {
    await login({ page, user: testStaff })
    const payload = await getPayload({ config })
    const [me] = (
      await payload.find({ collection: 'staff', where: { email: { equals: testStaff.email } } })
    ).docs
    for (const path of ['/admin/account', `/admin/collections/staff/${me.id}`]) {
      await page.goto(path)
      await expect(page.locator('#field-name')).toHaveValue(testStaff.name)
      await expect(page.locator('#field-email')).toHaveValue(testStaff.email)
      await expect(page.locator('.staff-card')).toHaveCount(0)
    }
  })

  test('a new person has no cards, and starts with Acceso on', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/staff/create')
    await expect(page.locator('#field-name')).toBeVisible()
    await expect(page.locator('.staff-card')).toHaveCount(0)
    await page.locator('#field-name').fill(newcomer.name)
    await page.locator('#field-email').fill(newcomer.email)
    await page.locator('#action-save').click()
    await expect(page).toHaveURL(/\/admin\/collections\/staff\/\d+/)
    await expect(page.getByRole('button', { name: 'Quitar acceso' })).toBeVisible()
  })
})
