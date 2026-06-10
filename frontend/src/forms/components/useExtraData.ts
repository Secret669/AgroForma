import { useCallback, useState } from 'react'

export function useExtraData(initial: Record<string, unknown> | null | undefined) {
  const [extra, setExtra] = useState<Record<string, unknown>>(initial ?? {})

  const setField = useCallback(<T>(key: string, value: T) => {
    setExtra(prev => ({ ...prev, [key]: value }))
  }, [])

  const getRows = useCallback(
    (key: string, defaults: Record<string, string>[] = []): Record<string, string>[] => {
      const val = extra[key]
      if (Array.isArray(val) && val.length > 0) return val as Record<string, string>[]
      return defaults
    },
    [extra],
  )

  const setRows = useCallback((key: string, rows: Record<string, string>[]) => {
    setExtra(prev => ({ ...prev, [key]: rows }))
  }, [])

  const get = useCallback(
    (key: string, def = ''): string => {
      const val = extra[key]
      return val !== undefined && val !== null ? String(val) : def
    },
    [extra],
  )

  return { extra, setExtra, setField, get, getRows, setRows }
}

export function fnum(v: string | number | null | undefined): number {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return isNaN(n) ? 0 : n
}

export function fmt(v: number, dec = 2): string {
  if (!isFinite(v) || isNaN(v)) return '—'
  return v.toLocaleString('uk-UA', { minimumFractionDigits: dec, maximumFractionDigits: dec })
}

export function sumRows(rows: Record<string, string>[], qtyKey: string, priceKey: string): number {
  return rows.reduce((s, r) => s + fnum(r[qtyKey]) * fnum(r[priceKey]), 0)
}
