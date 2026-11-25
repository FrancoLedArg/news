import { describe, expect, it } from 'vitest'

import { dollarToShow, weatherToShow } from '@/lib/readings'

// Tuesday 24/11/2026, 18:42 in Argentina.
const now = new Date('2026-11-24T21:42:00Z')
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString()

const weather = (readAt: string | null) => ({
  temperature: 22.8,
  sky: 'Nublado con tormenta sin precipitación',
  high: 21.3,
  low: 19.5,
  readAt,
})

const dollar = (readAt: string | null, oficialAt = '2026-11-24T18:00:00.000Z') => ({
  oficial: { buy: 1565, sell: 1615, priceAt: oficialAt },
  blue: { buy: 1680, sell: 1677.6, priceAt: '2026-11-24T21:02:00.000Z' },
  readAt,
})

describe('The weather widget', () => {
  it('shows the temperature, sky and today’s high and low, rounded', () => {
    expect(weatherToShow(weather(minutesAgo(5)), now)).toEqual({
      temperature: '23°',
      sky: 'Nublado con tormenta sin precipitación',
      high: '21°',
      low: '20°',
    })
  })

  it('shows the temperature and sky without high and low when the forecast had none for today', () => {
    expect(weatherToShow({ ...weather(minutesAgo(5)), high: null, low: null }, now)).toEqual({
      temperature: '23°',
      sky: 'Nublado con tormenta sin precipitación',
      high: null,
      low: null,
    })
  })

  it('is not available with no reading, or one over 1 hour old', () => {
    expect(weatherToShow(undefined, now)).toBeNull()
    expect(weatherToShow(weather(null), now)).toBeNull()
    expect(weatherToShow(weather(minutesAgo(60)), now)).not.toBeNull()
    expect(weatherToShow(weather(minutesAgo(61)), now)).toBeNull()
  })
})

describe('The dollar widget', () => {
  // Blue's time is when DolarApi read DolarHoy's page, not when the price moved (docs/research/weather-and-dollar-sources.md).
  it('shows oficial and blue, buy and sell, in Argentine format, and the oficial price’s time', () => {
    expect(dollarToShow(dollar(minutesAgo(30)), now)).toEqual({
      oficial: { buy: '$1.565', sell: '$1.615' },
      blue: { buy: '$1.680', sell: '$1.677,60' },
      when: 'Actualizado: 15:00',
    })
  })

  it('shows the last close when the oficial price is from an earlier day (weekends and holidays)', () => {
    const saturday = new Date('2026-11-21T13:00:00Z')
    const reading = dollar(new Date('2026-11-21T12:30:00Z').toISOString(), '2026-11-20T18:55:00Z')
    expect(dollarToShow(reading, saturday)?.when).toBe('Cierre: vie 20/11')
  })

  it('is not available with no reading, or one over 1 day old', () => {
    expect(dollarToShow(undefined, now)).toBeNull()
    expect(dollarToShow(dollar(null), now)).toBeNull()
    expect(dollarToShow(dollar(minutesAgo(24 * 60)), now)).not.toBeNull()
    expect(dollarToShow(dollar(minutesAgo(24 * 60 + 1)), now)).toBeNull()
  })
})
