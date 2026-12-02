import {
  BlocksFeature,
  BoldFeature,
  createServerFeature,
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  ItalicFeature,
  LinkFeature,
  lexicalEditor,
  OrderedListFeature,
  ParagraphFeature,
  UnorderedListFeature,
  UploadFeature,
} from '@payloadcms/richtext-lexical'
import type { Block } from 'payload'

import { embedNetwork } from '../lib/links'

const embed: Block = {
  slug: 'embed',
  labels: { singular: 'Video o red social', plural: 'Videos o redes sociales' },
  admin: {
    disableBlockName: true,
    // The link, the network's name and "Ver"; nothing is loaded from the networks in the admin (#121).
    components: { Label: '/components/admin/EmbedLabel#EmbedLabel' },
  },
  fields: [
    {
      name: 'url',
      label: 'Enlace',
      type: 'text',
      required: true,
      validate: (value: null | string | undefined) =>
        Boolean(value && embedNetwork(value)) ||
        'Pegue un enlace de YouTube, Instagram, X o Facebook.',
    },
  ],
}

const quote: Block = {
  slug: 'quote',
  labels: { singular: 'Cita', plural: 'Citas' },
  admin: { disableBlockName: true },
  fields: [
    { name: 'text', label: 'Frase', type: 'textarea', required: true },
    { name: 'author', label: 'Quién lo dijo', type: 'text', required: true },
  ],
}

// The answer is the normal text under it (#120).
const question: Block = {
  slug: 'question',
  labels: { singular: 'Pregunta', plural: 'Preguntas' },
  admin: { disableBlockName: true },
  fields: [{ name: 'text', label: 'Pregunta', type: 'text', required: true }],
}

// Our toolbar pieces: Lista and Lista numerada as buttons, Insertar with the blocks, Foto from the computer only.
const PostTextFeature = createServerFeature({
  key: 'postText',
  feature: { ClientFeature: '/components/admin/PostTextFeature#PostTextFeatureClient' },
})

/** The Texto editor (#107): only what the post page can show. */
export const postBodyEditor = lexicalEditor({
  features: [
    ParagraphFeature(),
    HeadingFeature({ enabledHeadingSizes: ['h2'] }),
    BoldFeature(),
    ItalicFeature(),
    // Only Texto and Dirección web: no new-tab box, no picking a document (#119).
    LinkFeature({
      fields: ({ defaultFields }) =>
        defaultFields.flatMap((field) =>
          'name' in field && field.name === 'text'
            ? [{ ...field, label: 'Texto' }]
            : 'name' in field && field.name === 'url'
              ? [{ ...field, label: 'Dirección web' }]
              : [],
        ),
    }),
    UnorderedListFeature(),
    OrderedListFeature(),
    UploadFeature({
      collections: {
        images: {
          fields: [
            { name: 'caption', label: 'Epígrafe', type: 'text' },
            { name: 'credit', label: 'Crédito de la foto', type: 'text' },
          ],
        },
      },
    }),
    BlocksFeature({ blocks: [embed, quote, question] }),
    PostTextFeature(),
    FixedToolbarFeature({ customGroups: { add: { order: 60 } } }),
    InlineToolbarFeature(),
  ],
})
