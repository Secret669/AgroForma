import { useCallback, useMemo, useState } from 'react'

const LS_KEY = 'agroforma:crop_memory'

function readMemory(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

function writeMemory(crops: string[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(crops))
}

export function useCropMemory(predefined: string[]) {
  const [custom, setCustom] = useState<string[]>(readMemory)

  const remember = useCallback((names: string[]) => {
    const predefinedSet = new Set(predefined.map(s => s.toLowerCase()))
    const newOnes = names
      .map(s => s.trim())
      .filter(s => s.length > 1 && !predefinedSet.has(s.toLowerCase()))

    if (newOnes.length === 0) return

    setCustom(prev => {
      const merged = [...new Set([...prev, ...newOnes])]
      if (merged.length === prev.length) return prev
      writeMemory(merged)
      return merged
    })
  }, [predefined])

  const suggestions = useMemo(() => {
    const seen = new Set(predefined.map(s => s.toLowerCase()))
    const extras = custom.filter(s => !seen.has(s.toLowerCase()))
    return [...predefined, ...extras]
  }, [predefined, custom])

  return { suggestions, remember }
}
