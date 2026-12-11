'use client'

import { useState } from 'react'

import { useLinkLogin } from '../../_hooks/useLinkLogin'
import { CodeStep } from '../CodeStep'
import { EmailStep } from '../EmailStep'
import { LoginCard } from '../LoginCard'

// The email travels with the step, so "Usar otro correo" keeps it filled in.
type Step =
  | { name: 'email'; email: string }
  | { name: 'link' }
  | { name: 'code'; email: string; failed?: string }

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
