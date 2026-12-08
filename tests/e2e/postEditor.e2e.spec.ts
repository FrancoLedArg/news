import { expect, type Page, test } from '@playwright/test'
import sharp from 'sharp'

import { addCategory } from '@/utils/db/categories'
import { addImage } from '@/utils/db/images'
import { postForEdit, publishPost, savePost } from '@/utils/db/posts'
import { safeBody } from '@/utils/postBody'
import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

// The link window's Texto box is a textbox too.
const text = (page: Page) =>
  page.getByRole('textbox', { name: 'Texto' }).and(page.locator('[contenteditable="true"]'))
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Formato del texto' })
const tool = (page: Page, name: string) => toolbar(page).getByRole('button', { name, exact: true })
const insert = async (page: Page, card: string) => {
  await tool(page, 'Insertar').click()
  await page.getByRole('menuitem', { name: card }).click()
}
const card = (page: Page, name: string) => text(page).getByRole('group', { name })
/** The text as saved, once the first autosave created the post. */
async function savedBody(page: Page) {
  await page.waitForURL(/\/notas\/\d+$/)
  return (await postForEdit(Number(page.url().split('/').pop())))?.body
}

const paragraph = (words: string) => ({
  root: {
    type: 'root',
    children: [{ type: 'paragraph', children: [{ type: 'text', text: words, format: 0 }] }],
  },
})

test.describe('The post editor (#178)', () => {
  let staffId: number
  let sports: number

  test.beforeEach(async ({ page }) => {
    await emptyDatabase()
    sports = (await addCategory({ name: 'Deportes' })).id
    const staff = await seedStaff('admin')
    staffId = Number(staff.id)
    await login(page, staff.email)
  })

  /** A post with everything Publicar needs, and this text. */
  async function completePost(body: object) {
    const cover = await addImage({ filename: 'tapa.webp', alt: 'Tapa', width: 1200, height: 675 })
    return savePost(
      {
        title: 'Lluvia en la capital',
        summary: 'Cayeron 80 milímetros.',
        categoryIds: [sports],
        coverImageId: cover.id,
        body,
      },
      staffId,
    )
  }

  test('has only the agreed buttons and menus, each with a Spanish name, on a laptop and a phone', async ({
    page,
  }) => {
    await page.goto(admin('/notas/nueva'))
    const names = [
      'Párrafo',
      'Negrita',
      'Cursiva',
      'Enlace',
      'Lista',
      'Lista numerada',
      'Insertar',
      'Deshacer',
      'Rehacer',
    ]
    await expect(toolbar(page).getByRole('button')).toHaveCount(names.length)
    for (const name of names) await expect(tool(page, name)).toBeVisible()

    await tool(page, 'Párrafo').click()
    await expect(
      page.getByRole('menu', { name: 'Tipo de texto' }).getByRole('menuitemradio'),
    ).toHaveText(['Párrafo', 'Subtítulo'])
    await page.keyboard.press('Escape')
    await tool(page, 'Insertar').click()
    await expect(page.getByRole('menu', { name: 'Insertar' }).getByRole('menuitem')).toHaveText([
      'Foto',
      'Video o red social',
      'Cita',
      'Pregunta',
    ])
    await expect(page.getByText('0 palabras · 1 min de lectura')).toBeVisible()
    // A click in the empty text is not typing: Nueva nota still saves nothing.
    await page.keyboard.press('Escape')
    await text(page).click()
    await page.waitForTimeout(2500)
    expect(page.url()).toMatch(/\/notas\/nueva$/)
    // One letter is typing.
    await page.keyboard.type('A')
    await page.waitForURL(/\/notas\/\d+$/)

    // A phone: one row of the 7 tools, icons only, still named (#122 4B).
    await page.setViewportSize({ width: 390, height: 844 })
    await page.keyboard.press('Escape')
    await expect(toolbar(page).getByRole('button').filter({ visible: true })).toHaveCount(7)
    for (const name of names.slice(0, 7)) await expect(tool(page, name)).toBeVisible()
    expect((await toolbar(page).boundingBox())?.height).toBeLessThan(56)
  })

  test('shows where the keyboard is: the text box border darkens when Tab reaches the text (#184)', async ({
    page,
  }) => {
    await page.goto(admin('/notas/nueva'))
    const box = text(page).locator('xpath=../..')
    const before = await box.evaluate((el) => getComputedStyle(el).borderColor)

    await tool(page, 'Insertar').focus()
    await page.keyboard.press('Tab')
    await expect(text(page)).toBeFocused()
    expect(await box.evaluate((el) => getComputedStyle(el).borderColor)).not.toBe(before)
  })

  test('works with the shortcuts, and keeps only Subtítulo, lists, bold and italic from a pasted Word text', async ({
    page,
  }) => {
    await page.goto(admin('/notas/nueva'))
    await text(page).click()
    await page.keyboard.type('## Por qué bajó\nLos cortes van de 14 a 22. ')
    await page.keyboard.press('ControlOrMeta+b')
    await page.keyboard.type('Día por medio.')
    await page.keyboard.press('ControlOrMeta+b')
    await page.keyboard.press('ControlOrMeta+u')
    await page.keyboard.type(
      ' Sin subrayado **fuerte** y *suave*\n- uno\ndos\n\n1. primero\n\n# no es título',
    )
    await expect(text(page).locator('h2')).toHaveText('Por qué bajó')
    await expect(text(page).locator('strong')).toHaveText(['Día por medio.', 'fuerte'])
    await expect(text(page).locator('em')).toHaveText('suave')
    await expect(text(page).locator('ul > li')).toHaveText(['uno', 'dos'])
    await expect(text(page).locator('ol > li')).toHaveText('primero')
    await expect(text(page).locator('h1')).toHaveCount(0)
    await expect(text(page)).toContainText('# no es título')

    await page.keyboard.press('Enter')
    await text(page).evaluate((box) => {
      const data = new DataTransfer()
      data.setData(
        'text/html',
        '<h1>Título de Word</h1><h3>Otro título</h3>' +
          '<p><b>negrita</b> <i>cursiva</i> <u>subrayado</u> <s>tachado</s> ' +
          '<span style="color:red;font-size:30px">rojo</span> <code>código</code> ' +
          '<a href="mailto:a@b.com">escribanos</a> <a href="https://botica.com.ar">BOTICA</a></p>' +
          '<ul><li>tres</li></ul><ol><li>segundo</li></ol>',
      )
      data.setData('text/plain', 'Título de Word')
      box.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      )
    })
    await expect(text(page).locator('h2')).toHaveText([
      'Por qué bajó',
      'Título de Word',
      'Otro título',
    ])
    await expect(text(page)).toContainText('escribanos')
    await expect(text(page).locator('a')).toHaveCount(1)
    await expect(text(page).locator('ul > li')).toContainText(['tres'])
    await expect(text(page).locator('ol > li')).toContainText(['segundo'])
    await expect(text(page).locator('[style]')).toHaveCount(0)

    await expect.poll(async () => JSON.stringify(await savedBody(page))).toContain('segundo')
    const body = await savedBody(page)
    expect(safeBody.safeParse(body).success).toBe(true)
    const formats = new Set(JSON.stringify(body).match(/"format":\d+/g))
    expect([...formats].sort()).toEqual(['"format":0', '"format":1', '"format":2'])
  })

  test('opens the link window with Ctrl/Cmd+K, refuses addresses that are not http(s), and Quitar removes the link', async ({
    page,
  }) => {
    await page.goto(admin('/notas/nueva'))
    await text(page).click()
    await page.keyboard.type('Visite el sitio')
    for (let i = 0; i < 8; i++) await page.keyboard.press('Shift+ArrowLeft')
    await page.keyboard.press('ControlOrMeta+k')
    const window = page.getByRole('dialog', { name: 'Agregar enlace' })
    await expect(window.getByLabel('Texto')).toHaveValue('el sitio')
    for (const refused of ['mailto:a@b.com', 'javascript:alert(1)', '/nota/otra']) {
      await window.getByLabel('Dirección web').fill(refused)
      await window.getByRole('button', { name: 'Guardar' }).click()
      await expect(
        window.getByText('Use una dirección que empiece con http:// o https://.'),
      ).toBeVisible()
    }
    await window.getByLabel('Dirección web').fill('https://botica.com.ar')
    await window.getByRole('button', { name: 'Guardar' }).click()
    await expect(window).toBeHidden()
    const link = text(page).getByRole('link', { name: 'el sitio' })
    await expect(link).toHaveAttribute('href', 'https://botica.com.ar')

    await link.click()
    const edit = page.getByRole('dialog', { name: 'Editar enlace' })
    await expect(edit.getByLabel('Dirección web')).toHaveValue('https://botica.com.ar')
    await edit.getByRole('button', { name: 'Quitar' }).click()
    await expect(text(page).getByRole('link')).toHaveCount(0)
    await expect(text(page)).toHaveText('Visite el sitio')

    // The Enlace button opens the same window.
    await tool(page, 'Enlace').click()
    await expect(page.getByRole('dialog', { name: 'Agregar enlace' })).toBeVisible()
  })

  test('inserts each card, shows its red line after leaving an empty field, and refuses other video sites', async ({
    page,
  }) => {
    await page.goto(admin('/notas/nueva'))
    await text(page).click()
    // Inserted from inside a list, a card lands after the list: a list item holds only text.
    await page.keyboard.type('- en la lista')
    await insert(page, 'Video o red social')
    const video = card(page, 'Video o red social')
    await expect(video).toBeVisible()
    await expect(text(page).locator('li [role="group"]')).toHaveCount(0)
    await video.getByLabel('Enlace').fill('https://vimeo.com/123')
    await video.getByLabel('Enlace').blur()
    await expect(
      video.getByText('Pegue un enlace de YouTube, Instagram, X o Facebook.'),
    ).toBeVisible()
    await video.getByLabel('Enlace').fill('https://www.youtube.com/watch?v=Q4rT8vLmPz0')
    await expect(video.getByText('Pegue un enlace')).toBeHidden()
    await expect(video.getByText('YouTube')).toBeVisible()
    await expect(video.getByRole('link', { name: 'Ver' })).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=Q4rT8vLmPz0',
    )

    await insert(page, 'Cita')
    const quote = card(page, 'Cita')
    await quote.getByLabel('Frase').focus()
    await expect(quote.getByText('Falta la frase.')).toBeHidden()
    await quote.getByLabel('Quién lo dijo').focus()
    await expect(quote.getByText('Falta la frase.')).toBeVisible()
    await expect(quote.getByText('Falta quién lo dijo.')).toBeHidden()

    await insert(page, 'Pregunta')
    const question = card(page, 'Pregunta')
    await question.getByLabel('Pregunta').focus()
    await question.getByLabel('Pregunta').blur()
    await expect(question.getByText('Falta la pregunta.')).toBeVisible()

    await insert(page, 'Foto')
    const window = page.getByRole('dialog')
    await window.locator('input[type="file"]').setInputFiles({
      name: 'rio.jpg',
      mimeType: 'image/jpeg',
      buffer: await sharp({
        create: { width: 1600, height: 900, channels: 3, background: '#3366aa' },
      })
        .jpeg()
        .toBuffer(),
    })
    await window.getByLabel('Descripción').fill('El río bajo')
    await window.getByRole('button', { name: 'Guardar' }).click()
    const photo = card(page, 'Foto')
    await expect(photo.getByRole('img', { name: 'El río bajo' })).toBeVisible()
    await photo.getByLabel('Epígrafe').fill('El río, a la tarde.')

    await expect
      .poll(async () => JSON.stringify(await savedBody(page)))
      .toContain('El río, a la tarde.')
    const types = (
      (await savedBody(page)) as { root: { children: { type: string }[] } }
    ).root.children.map((node) => node.type)
    expect(types).toEqual(
      expect.arrayContaining(['paragraph', 'embed', 'quote', 'question', 'photo']),
    )
  })

  test('keeps the text after a reload, and the site does not change until Publicar cambios', async ({
    page,
  }) => {
    const { id } = await completePost(paragraph('Texto publicado.'))
    await publishPost(id)
    await page.goto(admin(`/notas/${id}`))
    await expect(text(page)).toContainText('Texto publicado.')
    await text(page).click()
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.type('\nAgregado ahora.')
    await insert(page, 'Cita')
    await card(page, 'Cita').getByLabel('Frase').fill('No es de emergencia.')
    await card(page, 'Cita').getByLabel('Quién lo dijo').fill('La provincia')

    await expect.poll(async () => JSON.stringify(await savedBody(page))).toContain('La provincia')
    await page.reload()
    await expect(text(page)).toContainText('Agregado ahora.')
    await expect(card(page, 'Cita').getByLabel('Frase')).toHaveValue('No es de emergencia.')

    await page.goto('/nota/lluvia-en-la-capital')
    await expect(page.getByRole('article').first()).toContainText('Texto publicado.')
    await expect(page.getByRole('article').first()).not.toContainText('Agregado ahora.')

    await page.goto(admin(`/notas/${id}`))
    await page.getByRole('button', { name: 'Publicar cambios', exact: true }).click()
    await expect(page.getByText(/^Estado:/)).toContainText('Publicada')
    await page.goto('/nota/lluvia-en-la-capital')
    await expect(page.getByRole('article').first()).toContainText('Agregado ahora.')
    await expect(page.getByRole('article').first()).toContainText('«No es de emergencia.»')
  })

  test('lists an empty Cita or Pregunta under "Falta" and does not publish', async ({ page }) => {
    const { id } = await completePost(paragraph('Llovió.'))
    await page.goto(admin(`/notas/${id}`))
    const falta = page.getByText('Falta:').locator('..')
    await expect(falta).toBeHidden()

    await text(page).click()
    await page.keyboard.press('ControlOrMeta+End')
    await insert(page, 'Pregunta')
    await expect(falta.getByRole('button', { name: 'Texto' })).toBeVisible()
    await card(page, 'Pregunta').getByLabel('Pregunta').fill('¿Cuándo vuelve el agua?')
    await expect(falta).toBeHidden()

    await insert(page, 'Cita')
    await card(page, 'Cita').getByLabel('Frase').fill('Hay que cuidar el agua.')
    await expect(falta.getByRole('button', { name: 'Texto' })).toBeVisible()
    await page.getByRole('button', { name: 'Publicar', exact: true }).click()
    await expect(
      page
        .getByRole('region', { name: 'Avisos' })
        .getByText('No se pudo publicar. Revise los campos marcados.'),
    ).toBeVisible()
    await expect(card(page, 'Cita').getByText('Falta quién lo dijo.')).toBeVisible()
    await expect(page.getByText(/^Estado:/)).toContainText('Borrador')
    expect((await postForEdit(id))?.state).toBe('borrador')

    await falta.getByRole('button', { name: 'Texto' }).click()
    await expect(text(page)).toBeFocused()
  })
})
