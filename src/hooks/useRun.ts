'use client'

import { unstable_rethrow, useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { useToast } from '@/components/admin/Toasts'
import { failedMessage } from '@/utils/refused'

type Result<Data> = { data?: Data; serverError?: string; validationErrors?: unknown } | undefined

/** Runs an admin action from a button: a failure is a toast; a success calls `done` and reloads the server's data. */
export function useRun() {
  const router = useRouter()
  const toast = useToast()
  const [pending, startTransition] = useTransition()
  const run = <Data>(work: () => Promise<Result<Data>>, done: (data: Data | undefined) => void) =>
    startTransition(async () => {
      // A network failure rejects; Next's own redirect (an expired session) must still reach the router.
      const result = await work().catch((error: unknown) => unstable_rethrow(error))
      if (!result || result.serverError || result.validationErrors)
        toast({ message: result?.serverError ?? failedMessage, tone: 'error' })
      else {
        done(result.data)
        router.refresh()
      }
    })
  return { pending, run }
}
