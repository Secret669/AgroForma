import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  value: string
  onChange: (v: string) => void
  suggestions: string[]
  disabled?: boolean
  placeholder?: string
  className?: string
}

interface Rect { top: number; left: number; width: number; bottom: number }

export function SuggestInput({ value, onChange, suggestions, disabled, placeholder, className }: Props) {
  const [open, setOpen]             = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const [rect, setRect]             = useState<Rect | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = value.trim().length === 0
    ? suggestions.slice(0, 8)
    : suggestions.filter(s => s.toLowerCase().includes(value.toLowerCase())).slice(0, 8)

  useEffect(() => { setHighlighted(-1) }, [value])

  useLayoutEffect(() => {
    if (!open || !inputRef.current) return
    function update() {
      if (!inputRef.current) return
      const r = inputRef.current.getBoundingClientRect()
      setRect({ top: r.bottom, left: r.left, width: r.width, bottom: window.innerHeight - r.bottom })
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (inputRef.current && !inputRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  function pick(s: string) {
    onChange(s)
    setOpen(false)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === 'ArrowDown') { setOpen(true); e.preventDefault() }
      return
    }
    if (e.key === 'ArrowDown') {
      setHighlighted(h => Math.min(h + 1, filtered.length - 1))
      e.preventDefault()
    } else if (e.key === 'ArrowUp') {
      setHighlighted(h => Math.max(h - 1, -1))
      e.preventDefault()
    } else if (e.key === 'Enter' && highlighted >= 0) {
      pick(filtered[highlighted])
      e.preventDefault()
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const dropdown = open && !disabled && filtered.length > 0 && rect && createPortal(
    <ul
      style={{
        position: 'fixed',
        top: rect.top + 2,
        left: rect.left,
        width: Math.max(rect.width, 220),
        maxHeight: 208,
        zIndex: 9999,
      }}
      className="bg-white border border-neutral-200 rounded-md shadow-xl overflow-y-auto text-xs"
    >
      {filtered.map((s, i) => (
        <li
          key={s}
          onMouseDown={e => { e.preventDefault(); pick(s) }}
          className={`px-3 py-1.5 cursor-pointer transition-colors ${
            i === highlighted
              ? 'bg-agro-primary text-white'
              : 'text-neutral-700 hover:bg-green-50'
          }`}
        >
          {value.trim() ? highlight(s, value) : s}
        </li>
      ))}
    </ul>,
    document.body
  )

  return (
    <>
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        className={className}
        onChange={e => onChange(e.target.value)}
        onFocus={() => { if (!disabled) setOpen(true) }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={handleKeyDown}
      />
      {dropdown}
    </>
  )
}

function highlight(text: string, query: string) {
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, idx)}
      <span className="font-semibold">{text.slice(idx, idx + query.length)}</span>
      {text.slice(idx + query.length)}
    </>
  )
}
