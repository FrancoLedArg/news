import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'

import { addBlock } from '@/utils/db/blocks'
import { addCategory } from '@/utils/db/categories'
import { addImage, mediaDir } from '@/utils/db/images'
import { addPost } from '@/utils/db/posts'
import { addVisit } from '@/utils/db/readerCounts'
import { setSocialLink } from '@/utils/db/socialLinks'
import { addWidgetCheck } from '@/utils/db/widgetChecks'

/**
 * Fake data for `pnpm seed` and the browser tests (#171): 6 categories, 30 posts (so the Home page has a page 2),
 * ads in each place, social links, one good check per widget and yesterday's visits for Más leídas. Everything goes in through src/utils/db/.
 */

export const categoryNames = [
  'Política',
  'Deportes',
  'Interior',
  'Cultura',
  'Economía',
  'Policiales',
]

const headlines = [
  'El gobierno provincial anunció obras en la costanera',
  'Central Córdoba ganó de local y sueña con la Copa',
  'Llegan las lluvias al interior después de meses de sequía',
  'El Festival de la Chacarera ya tiene fecha y grilla',
  'Suben los precios de la canasta básica en la provincia',
  'Detienen a dos hombres por robos en el barrio Autonomía',
  'La Legislatura aprobó el presupuesto para el año próximo',
  'Mitre de Santiago prepara el clásico del domingo',
  'Frías inaugura su nuevo hospital regional',
  'Una muestra de arte santiagueño llega al Centro Cultural del Bicentenario',
  'Los comerciantes del centro piden más estacionamiento',
  'Secuestran droga en un control sobre la ruta 9',
  'Elecciones municipales: quiénes son los candidatos',
  'El básquet santiagueño suma un nuevo título nacional',
  'Termas de Río Hondo espera un fin de semana largo a pleno',
  'Se presentó la Feria del Libro con autores locales',
  'El dólar blue cerró la semana en alza',
  'Un incendio afectó un depósito en el parque industrial',
  'El intendente recorrió los barrios del sur de la ciudad',
  'Quimsa se quedó con el primer partido de la final',
  'Añatuya celebra su aniversario con un desfile',
  'Talleres de teatro gratuitos para jóvenes en la capital',
  'Los productores de algodón esperan una buena cosecha',
  'Choque en la avenida Belgrano sin heridos graves',
  'Nuevas líneas de colectivos unen La Banda con la capital',
  'El MotoGP vuelve al autódromo de Termas',
  'Loreto prepara su fiesta patronal',
  'La biblioteca provincial amplía su horario',
  'Créditos para pymes santiagueñas: cómo pedirlos',
  'La policía recuperó una moto robada en el barrio Huaico Hondo',
]

const text = (t: string, format = 0) => ({ type: 'text', text: t, format, version: 1 })
const paragraph = (...children: object[]) => ({ type: 'paragraph', children, version: 1 })

/** A short text with the parts the site shows today: paragraphs, a Subtítulo, a list, bold and italic. */
const body = (headline: string) => ({
  root: {
    type: 'root',
    version: 1,
    children: [
      paragraph(
        text(`${headline}. `),
        text('Esta es una nota de prueba', 1),
        text(' para ver el sitio.'),
      ),
      paragraph(
        text('Los vecinos se acercaron para conocer los detalles y '),
        text('opinar', 2),
        text('.'),
      ),
      { type: 'heading', tag: 'h2', version: 1, children: [text('Qué se sabe')] },
      {
        type: 'list',
        listType: 'bullet',
        version: 1,
        children: [
          {
            type: 'listitem',
            version: 1,
            children: [text('Fue confirmado por fuentes oficiales.')],
          },
          {
            type: 'listitem',
            version: 1,
            children: [text('Habrá más novedades en los próximos días.')],
          },
        ],
      },
    ],
  },
})

/** Writes a plain WebP with a label into media/ and saves its row. */
async function makeImage(
  name: string,
  label: string,
  width: number,
  height: number,
  color: string,
) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="${color}"/>
    <text x="50%" y="50%" font-family="sans-serif" font-size="${Math.round(height / 6)}" fill="#fff"
      text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`
  const filename = `seed-${name}.webp`
  await mkdir(mediaDir, { recursive: true })
  await sharp(Buffer.from(svg)).webp({ quality: 80 }).toFile(path.join(mediaDir, filename))
  return addImage({ filename, alt: label, width, height })
}

const colors = ['#1f4e79', '#7a2e2e', '#2e6b3a', '#6b4e2e', '#4b2e6b', '#2e5f6b']

/** Fills an empty database. `now` sets the posts' times and the widget checks. */
export async function seedDemo(now = new Date()) {
  const categories = []
  for (const name of categoryNames) categories.push(await addCategory({ name }))

  const covers = []
  for (const [i, color] of colors.entries()) {
    covers.push(await makeImage(`tapa-${i + 1}`, `Foto ${i + 1}`, 1200, 675, color))
  }

  // Newest first: post 1 an hour ago, each next one 5 hours older.
  const posts = []
  for (const [i, title] of headlines.entries()) {
    const main = categories[i % categories.length]
    const second = categories[(i + 2) % categories.length]
    const post = await addPost({
      title,
      summary: 'Una bajada corta que cuenta lo principal de la nota en una o dos líneas.',
      coverImageId: i % 5 === 4 ? null : covers[i % covers.length].id,
      coverCaption: 'Epígrafe de la foto.',
      photoCredit: 'Foto: Redacción',
      body: body(title),
      credits: 'Redacción BOTICA',
      categoryIds: i % 3 === 0 ? [main.id, second.id] : [main.id],
      publishedAt: new Date(now.getTime() - (1 + 5 * i) * 3_600_000),
    })
    posts.push(post)
  }

  // Más leídas: 6 posts with visits, most read first. Yesterday's, so today's counts start empty for the tests; older
  // posts, so tests that click a title on Home's first page find one link.
  const yesterday = new Date(now.getTime() - 24 * 3_600_000)
  const mostRead = [24, 21, 27, 22, 25, 28]
  for (const [rank, i] of mostRead.entries()) {
    for (let v = 0; v < 2 * (mostRead.length - rank); v++) {
      await addVisit(
        { post: posts[i].id, source: 'direct', device: 'phone', place: 'Santiago del Estero' },
        yesterday,
      )
    }
  }

  const banner = await makeImage('banner', 'Publicidad 970×250', 970, 250, '#b8860b')
  const bannerPhone = await makeImage('banner-celular', 'Publicidad 320×100', 320, 100, '#b8860b')
  await addBlock({
    type: 'ad',
    location: 'banner',
    advertiser: 'Farmacia del Centro',
    link: 'https://example.com/farmacia',
    imageId: banner.id,
    phoneImageId: bannerPhone.id,
  })
  const sideAd = await makeImage('lateral', 'Publicidad', 600, 600, '#8b3a62')
  await addBlock({
    type: 'ad',
    location: 'side',
    advertiser: 'Corralón San Martín',
    link: 'https://example.com/corralon',
    imageId: sideAd.id,
  })
  await addBlock({ type: 'widget', location: 'side', widget: 'mostRead' })
  await addBlock({ type: 'widget', location: 'side', widget: 'weather' })
  await addBlock({ type: 'widget', location: 'side', widget: 'dollar' })
  const promo = await makeImage('promo', 'Seguinos', 600, 1200, '#222222')
  await addBlock({
    type: 'promo',
    location: 'side',
    name: 'Redes',
    link: '/',
    imageId: promo.id,
    slots: 2,
  })

  await setSocialLink('youtube', 'https://www.youtube.com/@botica')
  await setSocialLink('instagram', 'https://www.instagram.com/botica')
  await setSocialLink('facebook', 'https://www.facebook.com/botica')

  await addWidgetCheck({
    widget: 'weather',
    checkedAt: now,
    ok: true,
    data: { temperature: 24, sky: 'Despejado', high: 31, low: 18 },
  })
  await addWidgetCheck({
    widget: 'dollar',
    checkedAt: now,
    ok: true,
    data: {
      oficial: { buy: 1565, sell: 1615, priceAt: now.toISOString() },
      blue: { buy: 1680, sell: 1700, priceAt: now.toISOString() },
    },
  })

  return {
    categories,
    postTitles: headlines,
    mostReadTitles: mostRead.slice(0, 5).map((i) => headlines[i]),
  }
}
