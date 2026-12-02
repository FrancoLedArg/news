import { test, expect } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

const stamp = Date.now()
const writer = { name: `Con notas e2e ${stamp}`, email: `e2e-writer-${stamp}@example.com` }
const idle = { name: `Sin notas e2e ${stamp}`, email: `e2e-idle-${stamp}@example.com` }
const postTitle = `Nota staff e2e ${stamp}`
let writerId: number
let idleId: number

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'posts', where: { title: { equals: postTitle } } })
  await payload.delete({
    collection: 'staff',
    where: { email: { in: [writer.email, idle.email] } },
  })
}

test.describe('Staff', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    const password = 'e2e-test-password'
    writerId = (await payload.create({ collection: 'staff', data: { ...writer, password } })).id
    idleId = (await payload.create({ collection: 'staff', data: { ...idle, password } })).id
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

  test('Eliminar is greyed out, with the reason, for someone with posts', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${writerId}`)
    await expect(page.getByRole('checkbox', { name: 'Acceso' })).toBeChecked()
    await expect(page.getByRole('button', { name: 'Eliminar' })).toBeDisabled()
    await expect(page.getByText('Tiene 1 nota con su firma')).toBeVisible()
  })

  test('Eliminar asks first, then deletes someone with no posts', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/staff/${idleId}`)
    await page.getByRole('button', { name: 'Eliminar' }).click()
    await page.getByRole('button', { name: 'Confirm' }).click()
    await expect(page).toHaveURL(/\/admin\/collections\/staff(\?|$)/)
    await expect(page.getByText(idle.email)).toHaveCount(0)
  })

  test('Mi cuenta has no Acceso and no Eliminar', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/account')
    await expect(page.locator('#field-name')).toHaveValue(testStaff.name)
    await expect(page.locator('#field-email')).toHaveValue(testStaff.email)
    await expect(page.getByRole('checkbox', { name: 'Acceso' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Eliminar' })).toHaveCount(0)
  })
})
