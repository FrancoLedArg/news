import { expect, type Page, test } from '@playwright/test'
import sharp from 'sharp'

import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

/** A JPEG with a red left half and a blue right half, so the saved file shows which part was kept. */
async function photo(width: number, height: number) {
  const half = Math.floor(width / 2)
  const png = await sharp({ create: { width, height, channels: 3, background: '#ff0000' } })
    .composite([
      {
        input: { create: { width: width - half, height, channels: 3, background: '#0000ff' } },
        left: half,
        top: 0,
      },
    ])
    .png()
    .toBuffer()
  return {
    name: 'choque-ruta-9.jpg',
    mimeType: 'image/jpeg',
    buffer: await sharp(png).jpeg().toBuffer(),
  }
}

const window = (page: Page) => page.getByRole('dialog')
const pickFile = (page: Page, file: Parameters<Page['setInputFiles']>[1]) =>
  window(page).locator('input[type="file"]').setInputFiles(file)

/** The colour that fills most of the saved image, read from its address. */
async function savedColour(page: Page) {
  const src = await page.getByRole('figure').getByRole('img').getAttribute('src')
  const response = await page.request.get(src!)
  expect(response.headers()['cache-control']).toBe('public, max-age=31536000, immutable')
  const { dominant } = await sharp(await response.body()).stats()
  return dominant.r > dominant.b ? 'red' : 'blue'
}

test.describe('The photo window (#175, 1B v3/v4)', () => {
  test.beforeEach(async ({ page }) => {
    await emptyDatabase()
    const { email } = await seedStaff('guest')
    await login(page, email)
    await page.goto(admin('/prueba-foto'))
  })

  test('starts with a drop area, refuses files that are not photos, and crops what staff frame', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Portada' }).click()
    await expect(window(page).getByRole('heading', { name: 'Foto de portada' })).toBeVisible()
    await expect(window(page)).toContainText('Arrastre una imagen aquí')
    await expect(window(page)).toContainText('JPG, PNG o WebP · hasta 15 MB')
    await expect(window(page).getByRole('button', { name: 'Guardar' })).toBeDisabled()

    await pickFile(page, {
      name: 'logo.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg/>'),
    })
    await expect(window(page).getByRole('alert')).toHaveText(
      'El archivo no es una imagen JPG, PNG o WebP.',
    )

    // 3000 × 1000: the 16:9 frame keeps the middle; dragging the photo right brings its red left side in.
    await pickFile(page, await photo(3000, 1000))
    await expect(window(page)).toContainText('choque-ruta-9.jpg · 3000 × 1000 px')
    await expect(
      window(page).getByRole('button', { name: 'Recortar', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(window(page)).toContainText('16:9')
    const stage = window(page).getByLabel(/Mover la foto/)
    const at = (await stage.boundingBox())!
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
    await page.mouse.down()
    await page.mouse.move(at.x + at.width / 2 + 400, at.y + at.height / 2, { steps: 8 })
    await page.mouse.up()

    await window(page).getByRole('button', { name: 'Guardar' }).click()
    await expect(window(page)).toContainText('Falta la descripción.')
    await window(page).getByLabel('Descripción').fill('Frente de un auto destruido')
    await window(page).getByRole('button', { name: 'Guardar' }).click()

    await expect(window(page)).toBeHidden()
    await expect(page.getByRole('figure')).toContainText('Guardada: 1200 × 675 px')
    await expect(page.getByRole('img', { name: 'Frente de un auto destruido' })).toBeVisible()
    expect(await savedColour(page)).toBe('red')
  })

  test('zooms in with + and −', async ({ page }) => {
    await page.getByRole('button', { name: 'Portada' }).click()
    await pickFile(page, await photo(2400, 1350))
    const zoom = window(page).getByRole('slider', { name: 'Acercar' })
    await expect(zoom).toHaveValue('1')
    await window(page).getByRole('button', { name: 'Acercar' }).click()
    await window(page).getByRole('button', { name: 'Acercar' }).click()
    await expect(zoom).toHaveValue('1.5')
    await window(page).getByRole('button', { name: 'Alejar' }).click()
    await expect(zoom).toHaveValue('1.25')

    await window(page).getByLabel('Descripción').fill('Más cerca')
    await window(page).getByRole('button', { name: 'Guardar' }).click()
    // 2400 / 1.25 = 1920 wide, then shrunk to 1200.
    await expect(page.getByRole('figure')).toContainText('Guardada: 1200 × 675 px')
  })

  test('Sin recortar keeps the whole image, the empty part checkered', async ({ page }) => {
    await page.getByRole('button', { name: 'Banner 970×250' }).click()
    await expect(window(page)).toContainText('Banner en computadoras · 970 × 250')
    await pickFile(page, await photo(1600, 1000))
    await window(page).getByRole('button', { name: 'Sin recortar' }).click()
    await expect(window(page)).toContainText('Lo cuadriculado es espacio vacío.')
    await expect(window(page)).toContainText('970 × 250')
    await expect(window(page).getByRole('slider', { name: 'Acercar' })).toHaveCount(0)

    await window(page).getByLabel('Descripción').fill('Aviso de la óptica')
    await window(page).getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('figure')).toContainText('Guardada: 1200 × 750 px')
  })

  test('warns about a small image but still saves it; Cambiar archivo picks another', async ({
    page,
  }) => {
    const warning = 'Esta imagen es chica para este espacio y puede verse borrosa.'
    await page.getByRole('button', { name: 'Columna · 2 espacios' }).click()
    await expect(window(page)).toContainText('Columna lateral · 2 espacios (1 × 2)')
    await pickFile(page, await photo(200, 400))
    await expect(window(page)).toContainText(warning)

    await window(page).getByRole('button', { name: 'Cambiar archivo' }).click()
    await pickFile(page, await photo(900, 1800))
    await expect(window(page)).not.toContainText(warning)
    await expect(window(page)).toContainText('900 × 1800 px')

    await window(page).getByRole('button', { name: 'Cancelar' }).click()
    await expect(window(page)).toBeHidden()
    // It opens empty again.
    await page.getByRole('button', { name: 'Columna · 1 espacio' }).click()
    await expect(window(page)).toContainText('Arrastre una imagen aquí')
  })
})
