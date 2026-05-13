import { forwardRef, useCallback } from 'react'
import type { ChangeEvent } from 'react'

interface NumberFieldProps {
  label: string
  tooltip?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  unit?: string
  disabled?: boolean
  error?: string
  name?: string
}

function formatForDisplay(raw: string): string {
  const num = parseFloat(raw.replace(',', '.'))
  if (isNaN(num)) return raw
  return num.toLocaleString('uk-UA', { maximumFractionDigits: 4 })
}

function parseToApi(display: string): string {
  return display.replace(/\s/g, '').replace(',', '.')
}

export const NumberField = forwardRef<HTMLInputElement, NumberFieldProps>(function NumberField(
  { label, tooltip, value, onChange, placeholder, unit, disabled, error, name },
  ref,
) {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value.replace(/[^\d.,\s-]/g, '')
      onChange(parseToApi(raw))
    },
    [onChange],
  )

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <label className="text-sm font-medium text-neutral-700">{label}</label>
        {tooltip && (
          <span className="group relative cursor-help" tabIndex={0} aria-label={tooltip}>
            <svg className="h-4 w-4 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="absolute left-5 top-0 z-10 hidden w-64 rounded-md bg-neutral-800 p-2 text-xs text-white shadow-lg group-hover:block group-focus:block">
              {tooltip}
            </span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input
          ref={ref}
          name={name}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          disabled={disabled}
          className={`w-full min-h-[44px] rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary ${
            error ? 'border-red-400 bg-red-50' : 'border-neutral-300'
          } ${disabled ? 'bg-neutral-100 text-neutral-500' : ''}`}
        />
        {unit && <span className="shrink-0 text-sm text-neutral-500">{unit}</span>}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
})
