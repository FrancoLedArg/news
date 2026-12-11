import { describe, expect, it } from 'vitest'

import { outcome, refusal } from './login'

describe('refusal', () => {
  it('names a blocked account', () => {
    expect(refusal({ status: 403, code: 'BANNED_USER' }, 'Otro')).toBe(
      'Esta cuenta no tiene acceso al panel.',
    )
  })

  it('asks for a new code once a code has used up its tries', () => {
    expect(refusal({ status: 403, code: 'TOO_MANY_ATTEMPTS' }, 'Otro')).toBe(
      'Demasiados intentos. Pida otro código.',
    )
  })

  it('asks to wait after too many requests', () => {
    expect(refusal({ status: 429 }, 'Otro')).toBe('Demasiados intentos. Espere un minuto.')
  })

  it('falls back to the step’s own message', () => {
    expect(
      refusal({ status: 400, code: 'INVALID_OTP' }, 'El código no sirve o ya venció. Pida otro.'),
    ).toBe('El código no sirve o ya venció. Pida otro.')
    expect(
      refusal({ status: 500 }, 'No se pudo enviar. Revise el correo e intente de nuevo.'),
    ).toBe('No se pudo enviar. Revise el correo e intente de nuevo.')
  })
})

describe('outcome', () => {
  it('says the connection failed when the request never reached the server', async () => {
    await expect(outcome(Promise.reject(new TypeError('Failed to fetch')), 'Otro')).resolves.toBe(
      'Sin conexión. Intente de nuevo.',
    )
  })

  it('names the refusal, or nothing when the call worked', async () => {
    await expect(
      outcome(Promise.resolve({ error: { status: 403, code: 'BANNED_USER' } }), 'Otro'),
    ).resolves.toBe('Esta cuenta no tiene acceso al panel.')
    await expect(outcome(Promise.resolve({ error: null }), 'Otro')).resolves.toBeUndefined()
  })
})
