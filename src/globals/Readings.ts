import type { Field, GlobalConfig } from 'payload'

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

/**
 * The last good weather and dollar readings, saved by /internal/refresh (ADR 0013). Staff can look but not edit:
 * only the refresh writes them, through the Local API.
 */
export const Readings: GlobalConfig = {
  slug: 'readings',
  label: 'Clima y dólar',
  admin: { group: false },
  access: { read: ({ req }) => Boolean(req.user), update: () => false },
  fields: [
    {
      name: 'weather',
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
      label: 'Dólar (DolarApi)',
      type: 'group',
      fields: [price('oficial', 'Oficial'), price('blue', 'Blue'), at('readAt', 'Leído')],
    },
  ],
}
