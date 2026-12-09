import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'

import { addImage } from '@/utils/db/images'

import { emptyDatabase } from '../../../../tests/helpers/db'

import { PostText } from '.'

const text = (t: string) => ({ type: 'text', text: t, format: 0, version: 1 })
const bodyOf = (...children: object[]) => ({ root: { type: 'root', version: 1, children } })
const html = async (...children: object[]) =>
  renderToStaticMarkup(await PostText({ body: bodyOf(...children) }))

beforeEach(emptyDatabase)

describe('PostText embeds', () => {
  it('draws YouTube as its no-cookie player, with a source line', async () => {
    const out = await html({
      type: 'embed',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3',
    })
    expect(out).toContain('<iframe')
    expect(out).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"')
    expect(out).toContain('loading="lazy"')
    expect(out).toContain('Video: YouTube')
  })

  it.each([
    [
      'Instagram',
      'https://www.instagram.com/p/C1abc/',
      'class="instagram-media"',
      'data-instgrm-permalink',
    ],
    ['X', 'https://x.com/botica/status/123', 'class="twitter-tweet"', 'data-dnt="true"'],
    ['Facebook', 'https://www.facebook.com/botica/posts/456', 'class="fb-post"', 'data-href'],
  ])(
    'draws %s as its own embed code, with a link to the post until its script runs',
    async (network, url, tag, attribute) => {
      const out = await html({ type: 'embed', url })
      expect(out).toContain(tag)
      expect(out).toContain(attribute)
      expect(out).toContain(`href="${url}"`)
      expect(out).toContain(`Ver la publicación en ${network}`)
      // The script waits for the reader to scroll near the post.
      expect(out).not.toContain('<script')
    },
  )

  it('shows a link for a YouTube address with no video in it', async () => {
    const out = await html({ type: 'embed', url: 'https://www.youtube.com/@botica' })
    expect(out).not.toContain('<iframe')
    expect(out).toContain('Ver en YouTube')
  })
})

describe('PostText cards', () => {
  it('shows a photo with its caption and credit, or either one alone', async () => {
    const image = await addImage({
      filename: 'a.webp',
      alt: 'Un control',
      width: 1200,
      height: 675,
    })
    const both = await html({
      type: 'photo',
      imageId: image.id,
      caption: 'En la ruta 9.',
      credit: 'Foto: Diego Paz',
    })
    expect(both).toContain('src="/media/a.webp"')
    expect(both).toContain('alt="Un control"')
    expect(both).toContain(
      '<figcaption class="text-meta leading-[1.45] text-text">En la ruta 9. <span class="text-muted">Foto: Diego Paz</span></figcaption>',
    )
    expect(
      await html({ type: 'photo', imageId: image.id, caption: 'En la ruta 9.', credit: '' }),
    ).toMatch(/<figcaption[^>]*>En la ruta 9\.<\/figcaption>/)
    expect(await html({ type: 'photo', imageId: image.id, credit: 'Foto: Diego Paz' })).toMatch(
      /<figcaption[^>]*><span class="text-muted">Foto: Diego Paz<\/span><\/figcaption>/,
    )
    expect(await html({ type: 'photo', imageId: image.id })).not.toContain('figcaption')
  })

  it('shows Cita with its author and Pregunta in bold', async () => {
    const out = await html(
      { type: 'quote', text: 'Queremos que la gente llegue a su casa.', author: 'Ramón Ledesma' },
      { type: 'question', text: '¿Por qué de día?' },
    )
    expect(out).toContain('«Queremos que la gente llegue a su casa.»')
    expect(out).toContain('Ramón Ledesma</figcaption>')
    expect(out).toContain('font-bold">¿Por qué de día?</p>')
  })

  it('skips a part that fails the safety check and shows the rest', async () => {
    const out = await html(
      { type: 'paragraph', children: [text('Antes.')] },
      {
        type: 'paragraph',
        children: [{ type: 'link', url: 'javascript:alert(1)', children: [text('mal')] }],
      },
      { type: 'table' },
      { type: 'paragraph', children: [text('Después.')] },
    )
    expect(out).toContain('Antes.')
    expect(out).toContain('Después.')
    expect(out).not.toContain('javascript')
    expect(out).not.toContain('mal')
  })
})
