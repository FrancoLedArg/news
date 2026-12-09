import { describe, expect, it } from 'vitest'

import { refusal } from './login'

describe('refusal', () => {
  it('names a blocked account', () => {
    expect(refusal(403, 'Otro')).toBe('Esta cuenta no tiene acceso al panel.')
  })

  it('asks to wait after too many tries', () => {
    expect(refusal(429, 'Otro')).toBe('Demasiados intentos. Espere un minuto.')
  })

  it('falls back to the step’s own message', () => {
    expect(refusal(400, 'El código no sirve o ya venció. Pida otro.')).toBe(
      'El código no sirve o ya venció. Pida otro.',
    )
    expect(refusal(500, 'No se pudo enviar. Revise el correo e intente de nuevo.')).toBe(
      'No se pudo enviar. Revise el correo e intente de nuevo.',
    )
  })
})
