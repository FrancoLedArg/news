import { describe, expect, it } from 'vitest'

import { skyKind } from './skyKind'

describe('The weather drawing', () => {
  // Every sky text in SMN's hourly file of tests/fixtures/readings/tiepre.zip, plus a made-up one.
  it.each([
    ['Despejado', 'clear'],
    ['Algo nublado', 'someClouds'],
    ['Parcialmente nublado', 'someClouds'],
    ['Nublado', 'cloudy'],
    ['Cubierto', 'overcast'],
    ['Nublado con lluvia', 'rain'],
    ['Cubierto con lluvia', 'rain'],
    ['Nublado con precipitación a la vista', 'rain'],
    ['Parcialmente nublado con precipitación a la vista', 'rain'],
    ['Cubierto con precipitación a la vista', 'rain'],
    ['Nublado con tormenta en la hora anterior', 'storm'],
    ['Nublado con tormenta sin precipitación', 'storm'],
    ['Cubierto con tormenta sin precipitación', 'storm'],
    ['Cubierto con tormenta', 'storm'],
    ['Nublado con nevada', 'snow'],
    ['Cubierto con niebla', 'fog'],
    ['Despejado con bruma', 'fog'],
    ['Algo nublado con polvo levantado por viento', 'dust'],
    ['Nublado con polvo en suspensión', 'dust'],
    ['Algo que SMN nunca mandó', 'cloudy'],
  ])('draws "%s" as %s', (sky, kind) => {
    expect(skyKind(sky)).toBe(kind)
  })
})
