import { useCallback, useEffect, useRef, useState } from 'react'
import { useFarmYearStore } from './store'
import type { ValidationIssues } from './api'

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface UseAutosaveOptions<T> {
  data: T
  saveFn: (data: T) => Promise<{ validation_issues: ValidationIssues }>
  debounceMs?: number
  enabled?: boolean
}

export function useAutosave<T>({
  data,
  saveFn,
  debounceMs = 1000,
  enabled = true,
}: UseAutosaveOptions<T>) {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dataRef = useRef(data)
  const prevDataRef = useRef<string>('')
  const saveFnRef = useRef(saveFn)
  const setValidationIssues = useFarmYearStore((s) => s.setValidationIssues)
  const setSaveStatus = useFarmYearStore((s) => s.setSaveStatus)

  // Keep refs current on every render (no deps, no re-renders)
  dataRef.current = data
  saveFnRef.current = saveFn

  // save is stable — depends only on stable Zustand actions
  const save = useCallback(async () => {
    const serialized = JSON.stringify(dataRef.current)
    if (serialized === prevDataRef.current) return
    prevDataRef.current = serialized

    setStatus('saving')
    setSaveStatus('saving')
    try {
      const result = await saveFnRef.current(dataRef.current)
      setValidationIssues(result.validation_issues)
      setStatus('saved')
      setSaveStatus('saved')
      setLastSavedAt(new Date())
    } catch {
      setStatus('error')
      setSaveStatus('error')
    }
  }, [setValidationIssues, setSaveStatus])

  // Serialize data so the effect only re-runs when values actually change,
  // not on every render (watch() always returns a new object reference)
  const serialized = JSON.stringify(data)

  useEffect(() => {
    if (!enabled) return
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(save, debounceMs)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [serialized, debounceMs, save, enabled])

  // Save immediately on unmount so switching tabs never loses pending data
  useEffect(() => {
    if (!enabled) return
    return () => { save() }
  }, [enabled, save])

  return { status, lastSavedAt, saveNow: save }
}
