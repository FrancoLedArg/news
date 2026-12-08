import { describe, expect, it } from 'vitest'

import { dollarToShow, serviceStatus, weatherToShow } from '@/utils/readings'

// Tuesday 24/11/2026, 18:42 in Argentina.
const now = new Date('2026-11-24T21:42:00Z')
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString()

const weather = (readAt: string) => ({
  data: {
    temperature: 22.8,
    sky: 'Nublado con tormenta sin precipitación',
    high: 21.3 as number | null,
    low: 19.5 as number | null,
  },
  checkedAt: new Date(readAt),
})

const dollar = (readAt: string, oficialAt = '2026-11-24T18:00:00.000Z') => ({
  data: {
    oficial: { buy: 1565, sell: 1615, priceAt: oficialAt },
    blue: { buy: 1680, sell: 1677.6, priceAt: '2026-11-24T21:02:00.000Z' },
  },
  checkedAt: new Date(readAt),
})

describe('The weather widget', () => {
  it('shows the temperature, sky and today’s high and low, rounded, and the reading’s time', () => {
    expect(weatherToShow(weather(minutesAgo(5)), now)).toEqual({
      temperature: '23°',
      sky: 'Nublado con tormenta sin precipitación',
      high: '21°',
      low: '20°',
      time: '18:37',
    })
  })

  it('shows the temperature and sky without high and low when the forecast had none for today', () => {
    expect(
      weatherToShow(
        {
          ...weather(minutesAgo(5)),
          data: { ...weather(minutesAgo(5)).data, high: null, low: null },
        },
        now,
      ),
    ).toEqual({
      temperature: '23°',
      sky: 'Nublado con tormenta sin precipitación',
      high: null,
      low: null,
      time: '18:37',
    })
  })

  it('is not available with no reading, or one over 1 hour old', () => {
    expect(weatherToShow(undefined, now)).toBeNull()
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
    expect(dollarToShow(dollar(minutesAgo(24 * 60)), now)).not.toBeNull()
    expect(dollarToShow(dollar(minutesAgo(24 * 60 + 1)), now)).toBeNull()
  })
})

describe('The start screen’s service status (Clima, Dólar)', () => {
  it('says "Funciona" with the last good reading’s time while it is at most 1 hour old', () => {
    expect(serviceStatus(minutesAgo(12), now)).toEqual({ down: false, time: '18:30' })
    expect(serviceStatus(minutesAgo(60), now)).toEqual({ down: false, time: '17:42' })
  })

  it('says "Caído" since the last good reading once it is more than 1 hour old (two refreshes in a row failed)', () => {
    expect(serviceStatus(minutesAgo(61), now)).toEqual({ down: true, time: '17:41' })
  })

  it('adds the day when the last good reading is from an earlier day, and has no time with no reading', () => {
    expect(serviceStatus('2026-11-23T10:10:00.000Z', now)).toEqual({
      down: true,
      time: '23/11 07:10',
    })
    expect(serviceStatus(null, now)).toEqual({ down: true, time: null })
  })
})
