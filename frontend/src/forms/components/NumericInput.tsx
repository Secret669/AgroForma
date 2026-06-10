const CLS = 'w-full border border-neutral-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-neutral-50'

interface Props {
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  className?: string
  step?: string
}

export function NumericInput({ value, onChange, disabled, className = CLS, step = 'any' }: Props) {
  return (
    <input
      type="number"
      step={step}
      min="0"
      value={value}
      onKeyDown={(e) => { if (e.key === '-') e.preventDefault() }}
      onChange={(e) => {
        const v = e.target.value
        onChange(v.startsWith('-') ? v.slice(1) : v)
      }}
      disabled={disabled}
      className={className}
    />
  )
}
