'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { HugeiconsIcon } from '@hugeicons/react'
import { Loading03Icon } from '@hugeicons/core-free-icons'
import {
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { authClient } from '@/lib/auth/client'
import { staffFormSchema } from '@/utils/staffForm'

const length = 6
// Better Auth allows 3 codes a minute.
const resendWait = 60
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const empty = () => Array<string>(length).fill('')
// The same email rule as the Staff form.
const emailStep = staffFormSchema.pick({ email: true })

/** Email → code (ADR 0017). The emailed link opens /ingresar#email=…&code=… and logs in by itself. */
export function LoginForm({ next }: { next: string }) {
  const [step, setStep] = useState<'email' | 'code'>('email')
  // The email step is a React Hook Form form (#165); the six code boxes are one custom control.
  const form = useForm({ resolver: zodResolver(emailStep), defaultValues: { email: '' } })
  const email = useWatch({ control: form.control, name: 'email' })
  const emailError = form.formState.errors.email?.message
  const [digits, setDigits] = useState(empty)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  const emailId = useId()
  const codeId = useId()
  const code = digits.join('')

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  // State changes only once the answer is in (a callback), so the link below can call this from an effect.
  const signIn = (mail: string, otp: string) =>
    authClient.signIn.emailOtp({ email: mail, otp }).then(({ error }) => {
      if (!error) return window.location.assign(next)
      form.setValue('email', mail)
      setStep('code')
      setBusy(false)
      setError(
        // A blocked account (admin plugin's ban).
        error.status === 403
          ? 'Esta cuenta no tiene acceso al panel.'
          : 'El código no sirve o ya venció. Pida otro.',
      )
    })

  useEffect(() => {
    const link = new URLSearchParams(window.location.hash.slice(1))
    const [mail, otp] = [link.get('email'), link.get('code')]
    if (!mail || !otp) return
    // The code leaves the address bar and the history at once.
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    void signIn(mail, otp)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, [])

  async function send({ email }: { email: string }) {
    setBusy(true)
    setError('')
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' })
    setBusy(false)
    if (error)
      return setError(
        error.status === 429
          ? 'Demasiados intentos. Espere un minuto.'
          : 'No se pudo enviar. Revise el correo e intente de nuevo.',
      )
    // Unknown and blocked addresses get this same screen, so nobody learns who is staff.
    setStep('code')
    setDigits(empty())
    setWait(resendWait)
  }

  // The code boxes, from authentication-6: typing or pasting fills the next boxes, Backspace and arrows move.
  const write = (nextDigits: string[], caret: number) => {
    setDigits(nextDigits)
    boxes.current[Math.min(caret, length - 1)]?.focus({ preventScroll: true })
  }
  const onChange = (index: number) => (event: ChangeEvent<HTMLInputElement>) => {
    const typed = event.target.value.replace(/\D/g, '')
    if (!typed) return
    const nextDigits = [...digits]
    let caret = index
    // A box can receive a whole code (phone autofill): it spreads over the next boxes.
    for (const char of typed.slice(digits[index] && typed.length > 1 ? 1 : 0)) {
      if (caret >= length) break
      nextDigits[caret] = char
      caret += 1
    }
    write(nextDigits, caret)
  }
  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault()
      const nextDigits = [...digits]
      if (nextDigits[index]) nextDigits[index] = ''
      else if (index > 0) {
        nextDigits[index - 1] = ''
        boxes.current[index - 1]?.focus({ preventScroll: true })
      }
      setDigits(nextDigits)
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      boxes.current[index - 1]?.focus({ preventScroll: true })
    } else if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault()
      boxes.current[index + 1]?.focus({ preventScroll: true })
    }
  }
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!text) return
    event.preventDefault()
    write(
      empty().map((_, i) => text[i] ?? ''),
      text.length,
    )
  }

  const errorLine = error && (
    <p className="text-[13.5px] font-medium text-hot-fg" role="alert">
      {error}
    </p>
  )
  const spinner = busy && (
    <HugeiconsIcon
      icon={Loading03Icon}
      size={16}
      strokeWidth={1.8}
      aria-hidden="true"
      className="animate-spin motion-reduce:animate-none"
    />
  )

  if (step === 'email')
    return (
      <form
        className="grid w-full max-w-[380px] gap-4"
        noValidate
        onSubmit={form.handleSubmit(send)}
      >
        <span className="logo mb-2.5 justify-self-center px-3.5 text-[26px]">BOTICA</span>
        <h1 className="text-center text-[26px] font-semibold tracking-[-0.01em]">
          Ingresar al panel
        </h1>
        <p className="text-center leading-normal text-muted">
          Escriba su correo. Le enviaremos un enlace para entrar.
        </p>
        <div className="grid gap-[7px]">
          <label htmlFor={emailId} className="font-semibold">
            Correo electrónico
          </label>
          <input
            id={emailId}
            type="email"
            className="field"
            placeholder="nombre@ejemplo.com"
            autoComplete="email"
            autoFocus
            aria-invalid={emailError ? true : undefined}
            {...form.register('email')}
          />
          {emailError && <p className="text-[13.5px] font-medium text-hot-fg">{emailError}</p>}
        </div>
        {errorLine}
        <button
          type="submit"
          className="btn w-full py-3 text-[15px]"
          disabled={busy || !email.trim()}
        >
          {spinner}
          Enviar enlace
        </button>
        <p className="text-center text-[12.5px] leading-normal text-muted">
          Solo para el staff de BOTICA.
        </p>
      </form>
    )

  return (
    <form
      className="grid w-full max-w-[380px] gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        setBusy(true)
        setError('')
        void signIn(email.trim(), code)
      }}
    >
      <span className="logo mb-2.5 justify-self-center px-3.5 text-[26px]">BOTICA</span>
      <h1 className="text-center text-[26px] font-semibold tracking-[-0.01em]">Revise su correo</h1>
      <p className="text-center leading-normal text-muted">
        Enviamos un enlace a <b className="text-fg">{email}</b>. Ábralo en esta computadora, o
        escriba aquí el código de 6 cifras.
      </p>
      <div role="group" aria-labelledby={codeId} className="grid grid-cols-6 gap-2">
        <span id={codeId} className="sr-only">
          Código de 6 cifras
        </span>
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => {
              boxes.current[i] = el
            }}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            autoFocus={i === 0}
            value={digit}
            onChange={onChange(i)}
            onKeyDown={onKeyDown(i)}
            onPaste={onPaste}
            aria-label={`Cifra ${i + 1}`}
            disabled={busy}
            className="aspect-[1/1.15] w-full min-w-0 rounded-ui border border-field-line bg-canvas text-center text-[22px] font-semibold tabular-nums focus:border-fg focus:shadow-[0_0_0_3px_var(--chip)] focus:outline-none"
          />
        ))}
      </div>
      {errorLine}
      <button
        type="submit"
        className="btn w-full py-3 text-[15px]"
        disabled={busy || code.length < length}
      >
        {spinner}
        Ingresar
      </button>
      <div className="flex flex-wrap justify-between gap-3 text-[13.5px]">
        {wait > 0 ? (
          <span className="text-muted tabular-nums">Enviar otro código en {clock(wait)}</span>
        ) : (
          <button
            type="button"
            className="cursor-pointer underline"
            onClick={() => void send({ email: email.trim() })}
            disabled={busy}
          >
            Enviar otro código
          </button>
        )}
        <button
          type="button"
          className="cursor-pointer underline"
          onClick={() => {
            setStep('email')
            setError('')
          }}
        >
          Usar otro correo
        </button>
      </div>
      <p className="text-[12.5px] leading-normal text-muted">
        El enlace y el código sirven una sola vez y vencen en pocos minutos.
      </p>
    </form>
  )
}
