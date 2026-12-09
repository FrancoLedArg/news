'use client'

import { useState } from 'react'

import { CodeStep } from './CodeStep'
import { EmailStep } from './EmailStep'
import { useLinkLogin } from './useLinkLogin'

/** Email → code (ADR 0017): which step shows, and the email between them. */
export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState('')
  // The code step is open; `failed` is the emailed link's refusal, when the link opened it.
  const [codeStep, setCodeStep] = useState<{ failed?: string }>()
  const openCodeStep = (sentTo: string, failed?: string) => {
    setEmail(sentTo)
    setCodeStep({ failed })
  }
  useLinkLogin(next, openCodeStep)

  return codeStep ? (
    <CodeStep
      email={email}
      next={next}
      failed={codeStep.failed}
      onBack={() => setCodeStep(undefined)}
    />
  ) : (
    <EmailStep email={email} onSent={openCodeStep} />
  )
}
