import type { Field, GlobalConfig } from 'payload'

import { isLinkTo } from '../lib/links'
import { refreshSite } from '../lib/refreshSite'

const at = (name: string, label: string): Field => ({
  name,
  label,
  type: 'date',
  admin: { date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd/MM/yyyy HH:mm' } },
})

const price = (name: string, label: string): Field => ({
  name,
  label,
  type: 'group',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'buy', label: 'Compra', type: 'number' },
        { name: 'sell', label: 'Venta', type: 'number' },
      ],
    },
    at('priceAt', 'Hora del precio'),
  ],
})

const network = (name: string, label: string, domains: string[]): Field => ({
  name,
  label,
  type: 'text',
  admin: { placeholder: `https://www.${domains[0]}/…` },
  validate: (value: unknown) =>
    !value ||
    (typeof value === 'string' && isLinkTo(value, domains)) ||
    `Debe ser un enlace de ${label} (${domains.join(' o ')}).`,
})

// Only the refresh writes the readings, through the Local API, which skips access rules.
const readOnly = { update: () => false }

/**
 * Datos del sitio (#113): the footer's social links, which staff edit, and the last good weather and dollar
 * readings, saved by /internal/refresh (ADR 0013), which staff can only look at.
 */
export const Readings: GlobalConfig = {
  slug: 'readings',
  label: 'Datos del sitio',
  access: { read: ({ req }) => Boolean(req.user), update: ({ req }) => Boolean(req.user) },
  // The footer shows the links (ADR 0003).
  hooks: { afterChange: [refreshSite] },
  fields: [
    {
      name: 'social',
      label: 'Redes',
      type: 'group',
      admin: {
        description:
          'Aparecen en el pie del sitio. Cada campo acepta solo un enlace de esa red. Vacío: no aparece en el sitio.',
      },
      fields: [
        network('youtube', 'YouTube', ['youtube.com', 'youtu.be']),
        network('instagram', 'Instagram', ['instagram.com']),
        network('facebook', 'Facebook', ['facebook.com']),
      ],
    },
    {
      name: 'weather',
      access: readOnly,
      label: 'Clima (SMN)',
      type: 'group',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'temperature', label: 'Temperatura (°C)', type: 'number' },
            { name: 'high', label: 'Máxima de hoy (°C)', type: 'number' },
            { name: 'low', label: 'Mínima de hoy (°C)', type: 'number' },
          ],
        },
        { name: 'sky', label: 'Cielo', type: 'text' },
        at('readAt', 'Leído'),
      ],
    },
    {
      name: 'dollar',
      access: readOnly,
      label: 'Dólar (DolarApi)',
      type: 'group',
      fields: [price('oficial', 'Oficial'), price('blue', 'Blue'), at('readAt', 'Leído')],
    },
  ],
}
