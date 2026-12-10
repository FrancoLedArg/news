'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const pause = 2_000
const atLeastEvery = 10_000
const retryAfter = 10_000
// The form's values are plain JSON (the text is Lexical's JSON): equal content is the same post.
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/**
 * The post form's autosave (#170): saves 2 s after typing stops, and at least every 10 s during non-stop typing.
 * One save at a time; changes made during a save go in the next one. A failed save is retried. `flush` saves now
 * (leaving the form, Publicar) and resolves true once everything typed is saved. Opening a form saves nothing:
 * only values that differ from `savedAtStart` (the first values by default) are saved.
 */
export function useAutosave<T>(
  values: T,
  save: (values: T) => Promise<boolean>,
  /** What the server has, when the first values are not it. */
  savedAtStart: T = values,
) {
  const [saved, setSaved] = useState(savedAtStart)
  const [failed, setFailed] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const latest = useRef(values)
  const savedRef = useRef(savedAtStart)
  const firstChange = useRef<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const running = useRef<Promise<boolean> | null>(null)
  const saveRef = useRef(save)
  useEffect(() => {
    latest.current = values
    saveRef.current = save
  })

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current)
    // Until nothing typed is left unsaved: what was typed during a save goes in the next one.
    for (;;) {
      while (running.current) await running.current
      const sending = latest.current
      if (same(sending, savedRef.current)) return true
      firstChange.current = null
      running.current = saveRef.current(sending).catch(() => false)
      const ok = await running.current
      running.current = null
      setFailed(!ok)
      if (!ok) {
        setAttempts((n) => n + 1)
        return false
      }
      savedRef.current = sending
      setSaved(sending)
    }
  }, [])

  useEffect(() => {
    if (!failed) return
    const retry = setTimeout(() => void flush(), retryAfter)
    return () => clearTimeout(retry)
  }, [failed, attempts, flush])

  useEffect(() => {
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-event-handler -- the save timer runs outside React and follows every change of the watched values
    if (same(values, savedRef.current)) return
    firstChange.current ??= Date.now()
    const wait = Math.min(pause, firstChange.current + atLeastEvery - Date.now())
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), Math.max(0, wait))
  }, [values, flush])

  useEffect(() => () => clearTimeout(timer.current), [])

  /** The form now shows `next`, already saved on the server (Descartar): nothing to save. */
  const reset = useCallback((next: T) => {
    clearTimeout(timer.current)
    firstChange.current = null
    latest.current = next
    savedRef.current = next
    setSaved(next)
  }, [])

  return { flush, reset, failed, unsaved: !same(values, saved) || failed }
}
