'use client'

import { Button, TextInput } from '@payloadcms/ui'
import { createAuthClient } from 'better-auth/client'
import { emailOTPClient } from 'better-auth/client/plugins'
import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react'

const auth = createAuthClient({ plugins: [emailOTPClient()] })
// Matches Better Auth's limit of 3 codes a minute.
const resendWait = 60

export function LoginForm({ next }: { next: string }) {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  // State changes only once the answer is in (a callback), so the link below can call this from an effect.
  const signIn = (mail: string, otp: string) =>
    auth.signIn.emailOtp({ email: mail, otp }).then(({ error }) => {
      if (!error) return window.location.assign(next)
      setEmail(mail)
      setStep('code')
      setBusy(false)
      setError(
        error.code === 'ACCESS_OFF'
          ? 'Esta cuenta no tiene acceso al panel.'
          : 'El código no sirve o ya venció. Pida otro.',
      )
    })

  // The emailed link opens /admin/login#email=…&code=… and logs in with that code.
  useEffect(() => {
    const link = new URLSearchParams(window.location.hash.slice(1))
    const [mail, otp] = [link.get('email'), link.get('code')]
    if (!mail || !otp) return
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    void signIn(mail, otp)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, [])

  async function send(e?: FormEvent) {
    e?.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await auth.emailOtp.sendVerificationOtp({
      email: email.trim(),
      type: 'sign-in',
    })
    setBusy(false)
    if (error)
      return setError(
        error.status === 429
          ? 'Demasiados intentos. Espere un minuto.'
          : 'No se pudo enviar. Revise el correo e intente de nuevo.',
      )
    setStep('code')
    setCode('')
    setWait(resendWait)
  }

  if (step === 'email')
    return (
      <form className="login__form staff-login" onSubmit={send}>
        <span className="staff-login__logo">BOTICA</span>
        <h1>Ingresar al panel</h1>
        <p className="staff-login__lead">Escriba su correo. Le enviaremos un enlace para entrar.</p>
        <TextInput
          path="email"
          label="Correo electrónico"
          required
          value={email}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
          htmlAttributes={{ autoComplete: 'email' }}
        />
        {error && (
          <p className="staff-login__error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" size="large" disabled={busy || !email.trim()}>
          Enviar enlace
        </Button>
        <p className="staff-login__fine">Solo para el staff de BOTICA.</p>
      </form>
    )

  return (
    <form
      className="login__form staff-login"
      onSubmit={(e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        void signIn(email.trim(), code)
      }}
    >
      <span className="staff-login__logo">BOTICA</span>
      <h1>Revise su correo</h1>
      <p className="staff-login__lead">
        Enviamos un enlace a <b>{email}</b>. Ábralo en esta computadora, o escriba aquí el código de
        6 cifras.
      </p>
      <label className="staff-login__code">
        <span className="staff-login__sr-only">Código de 6 cifras</span>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
        />
        <span className="staff-login__boxes" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={i === code.length ? 'current' : undefined}>
              {code[i]}
            </span>
          ))}
        </span>
      </label>
      {error && (
        <p className="staff-login__error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" size="large" disabled={busy || code.length < 6}>
        Ingresar
      </Button>
      <div className="staff-login__links">
        {wait > 0 ? (
          <span>
            Enviar otro código en {Math.floor(wait / 60)}:{String(wait % 60).padStart(2, '0')}
          </span>
        ) : (
          <button
            type="button"
            className="staff-login__link"
            onClick={() => send()}
            disabled={busy}
          >
            Enviar otro código
          </button>
        )}
        <button
          type="button"
          className="staff-login__link"
          onClick={() => {
            setStep('email')
            setError('')
          }}
        >
          Usar otro correo
        </button>
      </div>
      <p className="staff-login__fine">
        El enlace y el código sirven una sola vez y vencen en pocos minutos.
      </p>
    </form>
  )
}
