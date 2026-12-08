import { expect, type Page, test } from '@playwright/test'

import { addPost } from '../../src/utils/db/posts'
import { addStaff, staffMember } from '../../src/utils/db/staff'
import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

const toasts = (page: Page) => page.getByRole('region', { name: 'Avisos' })
const accessCard = (page: Page) => page.getByRole('region', { name: 'Acceso al panel' })
const deleteCard = (page: Page) => page.getByRole('region', { name: 'Eliminar persona' })

test.describe('Staff (#181)', () => {
  let me: { id: string; email: string }

  test.beforeEach(async ({ page }) => {
    await emptyDatabase()
    me = await seedStaff('admin')
    await login(page, me.email)
  })

  test('lists everyone with their role and access, and searches by name', async ({ page }) => {
    await seedStaff('guest', { banned: true })
    await page.goto(admin('/staff'))

    await expect(page.getByRole('heading', { level: 1, name: 'Staff' })).toBeVisible()
    await expect(page.getByText('Las personas que pueden entrar al panel.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Nuevo Staff' })).toBeVisible()
    const rows = page.getByRole('row')
    await expect(rows).toHaveText([
      'NombreCorreoRolAcceso',
      'Lucía Pazlucia@botica.testAdministradorSí',
      'Martín Ruizmartin@botica.testInvitadoNo',
    ])
    await expect(page.getByText('1–2 de 2')).toBeVisible()

    await page.getByRole('searchbox', { name: 'Buscar por Nombre' }).fill('martin')
    await expect(rows).toHaveCount(2)
    await expect(rows.nth(1)).toContainText('Martín Ruiz')

    await page.getByRole('link', { name: 'Martín Ruiz' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Martín Ruiz' })).toBeVisible()
  })

  test('adds a new person, who starts as a guest with access', async ({ page }) => {
    await page.goto(admin('/staff'))
    await page.getByRole('link', { name: 'Nuevo Staff' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Nuevo Staff' })).toBeVisible()
    // No cards before the person exists.
    await expect(accessCard(page)).toHaveCount(0)
    await expect(deleteCard(page)).toHaveCount(0)

    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('Escriba el nombre.')).toBeVisible()

    await page.getByLabel('Nombre').fill('Sol Díaz')
    await page.getByLabel('Correo').fill('lucia@botica.test')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('Ya hay una persona con ese correo.')).toBeVisible()

    await page.getByLabel('Correo').fill('sol@botica.test')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Sol Díaz' })).toBeVisible()
    await expect(toasts(page)).toContainText('Persona agregada.')
    await expect(accessCard(page).getByLabel('Rol')).toHaveValue('guest')
    await expect(accessCard(page).getByRole('button', { name: 'Quitar acceso' })).toBeVisible()
  })

  test('saves a name and email with Guardar, and asks before leaving unsaved changes', async ({
    page,
  }) => {
    const guest = await seedStaff('guest')
    await page.goto(admin(`/staff/${guest.id}`))

    await expect(page.getByText(/^Modificado hace/)).toBeVisible()
    await page.getByLabel('Nombre').fill('Martín Ruiz Díaz')
    await page.getByRole('link', { name: 'Volver a Staff' }).click()
    const leave = page.getByRole('dialog', { name: 'Hay cambios sin guardar. ¿Salir igual?' })
    await expect(leave).toBeVisible()
    await leave.getByRole('button', { name: 'Quedarse' }).click()

    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(toasts(page)).toContainText('Cambios guardados.')
    await expect(page.getByRole('heading', { level: 1, name: 'Martín Ruiz Díaz' })).toBeVisible()

    // Saved: nothing to ask.
    await page.getByRole('link', { name: 'Volver a Staff' }).click()
    await expect(page.getByRole('link', { name: 'Martín Ruiz Díaz' })).toBeVisible()
  })

  test('takes access away after a confirm, and gives it back at once', async ({ page }) => {
    const guest = await seedStaff('guest')
    await page.goto(admin(`/staff/${guest.id}`))

    await accessCard(page).getByRole('button', { name: 'Quitar acceso' }).click()
    const confirm = page.getByRole('dialog', { name: '¿Quitar el acceso a Martín Ruiz?' })
    await expect(confirm).toContainText('Su sesión se cierra y no puede volver a entrar al panel.')
    await confirm.getByRole('button', { name: 'Quitar acceso' }).click()

    await expect(accessCard(page).getByRole('button', { name: 'Devolver acceso' })).toBeVisible()
    expect((await staffMember(Number(guest.id)))?.banned).toBe(true)

    await accessCard(page).getByRole('button', { name: 'Devolver acceso' }).click()
    await expect(accessCard(page).getByRole('button', { name: 'Quitar acceso' })).toBeVisible()
    expect((await staffMember(Number(guest.id)))?.banned).toBe(false)
  })

  test('changes the role at once', async ({ page }) => {
    const guest = await seedStaff('guest')
    await page.goto(admin(`/staff/${guest.id}`))

    await accessCard(page).getByLabel('Rol').selectOption('Administrador')
    await expect(toasts(page)).toContainText('Rol cambiado.')
    expect((await staffMember(Number(guest.id)))?.role).toBe('admin')
  })

  test('deletes a person with no posts, after a confirm', async ({ page }) => {
    const guest = await seedStaff('guest')
    await page.goto(admin(`/staff/${guest.id}`))

    await expect(deleteCard(page)).toContainText('No tiene notas. Se pide confirmación.')
    await deleteCard(page).getByRole('button', { name: 'Eliminar' }).click()
    const confirm = page.getByRole('dialog', { name: '¿Eliminar a Martín Ruiz?' })
    await confirm.getByRole('button', { name: 'Eliminar' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Staff' })).toBeVisible()
    await expect(toasts(page)).toContainText('Persona eliminada.')
    await expect(page.getByRole('link', { name: 'Martín Ruiz' })).toHaveCount(0)
  })

  test('keeps a person with posts from being deleted, and says why', async ({ page }) => {
    const guest = await seedStaff('guest')
    await addPost({ title: 'Una nota', summary: '', categoryIds: [], authorId: Number(guest.id) })
    await page.goto(admin(`/staff/${guest.id}`))

    await expect(deleteCard(page).getByRole('button', { name: 'Eliminar' })).toBeDisabled()
    await expect(deleteCard(page)).toContainText(
      'Tiene 1 nota con su firma. Para quitarle la entrada, quite su acceso.',
    )
  })

  test('shows no Acceso or Eliminar on your own page', async ({ page }) => {
    await page.goto(admin(`/staff/${me.id}`))

    await expect(page.getByRole('heading', { level: 1, name: 'Lucía Paz' })).toBeVisible()
    await expect(accessCard(page)).toHaveCount(0)
    await expect(deleteCard(page)).toHaveCount(0)
  })

  test('answers an unknown person with Not found', async ({ page }) => {
    const response = await page.goto(admin('/staff/999'))
    expect(response?.status()).toBe(404)
  })
})

test('keeps a guest out of Staff (#181)', async ({ page }) => {
  await emptyDatabase()
  const other = await addStaff({ name: 'Ana', email: 'ana@botica.test', role: 'admin' })
  const { email } = await seedStaff('guest')
  await login(page, email)

  for (const path of ['/staff', '/staff/nuevo', `/staff/${other.id}`]) {
    await page.goto(admin(path))
    await expect(page.getByRole('heading', { level: 1, name: 'Sin permiso' })).toBeVisible()
  }
})
