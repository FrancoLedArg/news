'use client'

import { useState } from 'react'

import { CodeStep } from './CodeStep'
import { EmailStep } from './EmailStep'
import { LoginCard } from './LoginCard'
import { useLinkLogin } from './useLinkLogin'

/** The step on screen; the email travels with it, so "Usar otro correo" keeps it filled in. */
type Step =
  | { name: 'email'; email: string }
  | { name: 'link' }
  | { name: 'code'; email: string; failed?: string }

/**
 * Email → code (ADR 0017), or the emailed link (`linking`): it logs in by itself, and a refused link opens the code
 * step with the refusal (`failed`).
 */
export function LoginForm({ next, linking }: { next: string; linking: boolean }) {
  const [step, setStep] = useState<Step>(linking ? { name: 'link' } : { name: 'email', email: '' })
  useLinkLogin(next, (email, failed) => setStep({ name: 'code', email, failed }))

  if (step.name === 'link')
    return <LoginCard title="Ingresando…" text="Estamos comprobando su enlace." />
  if (step.name === 'code')
    return (
      <CodeStep
        email={step.email}
        next={next}
        failed={step.failed}
        onBack={() => setStep({ name: 'email', email: step.email })}
      />
    )
  return <EmailStep email={step.email} onSent={(email) => setStep({ name: 'code', email })} />
}
