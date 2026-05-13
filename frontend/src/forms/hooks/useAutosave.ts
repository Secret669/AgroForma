import { useCallback, useEffect, useRef, useState } from 'react'

type SaveFn<T> = (data: T) => Promise<void>

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'conflict'

export function useAutosave<T>(data: T, saveFn: SaveFn<T>, debounceMs = 1000) {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dataRef = useRef(data)

  dataRef.current = data

  const save = useCallback(async () => {
    setStatus('saving')
    try {
      await saveFn(dataRef.current)
      setStatus('saved')
      setLastSavedAt(new Date())
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 409) {
        setStatus('conflict')
      } else {
        setStatus('error')
      }
    }
  }, [saveFn])

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(save, debounceMs)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [data, debounceMs, save])

  return { status, lastSavedAt, saveNow: save }
}
