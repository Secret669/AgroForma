import { useState } from 'react'

interface FormRowProps {
  label: string
  unit?: React.ReactNode
  tip?: string
  children: React.ReactNode
  subLabel?: string
}

export function FormRow({ label, unit, tip, children, subLabel }: FormRowProps) {
  const [showTip, setShowTip] = useState(false)
  return (
    <div className="flex items-start gap-2 min-h-[32px]">
      <div className="w-56 shrink-0 pt-1.5">
        <span className="text-sm text-neutral-600">{label}</span>
        {subLabel && <div className="text-xs text-neutral-400">{subLabel}</div>}
        {tip && (
          <button
            type="button"
            onClick={() => setShowTip(v => !v)}
            className="ml-1 text-neutral-300 hover:text-blue-500 text-xs leading-none align-middle"
            title="Підказка"
          >?</button>
        )}
      </div>
      <div className="flex-1 min-w-0">{children}</div>
      {unit && <div className="w-20 shrink-0 pt-1.5 text-xs text-neutral-400">{unit}</div>}
      {tip && showTip && (
        <div className="absolute z-10 mt-8 ml-4 max-w-xs bg-white border border-blue-200 rounded shadow-md px-3 py-2 text-xs text-neutral-700">
          {tip}
        </div>
      )}
    </div>
  )
}

interface CalcRowProps {
  label: string
  value: string | null | undefined
  unit?: string
  highlight?: boolean
}

export function CalcRow({ label, value, unit, highlight }: CalcRowProps) {
  return (
    <div className={`flex items-center gap-2 min-h-[28px] ${highlight ? 'border-t border-neutral-300 pt-2 mt-1' : ''}`}>
      <div className="w-56 shrink-0 text-sm text-neutral-600">{label}</div>
      <div className="flex-1">
        <input
          readOnly
          value={value ?? '—'}
          className={`w-full px-3 py-1 text-sm rounded border ${
            highlight
              ? 'bg-blue-50 border-blue-200 text-blue-800 font-semibold'
              : 'bg-neutral-50 border-neutral-200 text-neutral-600'
          }`}
        />
      </div>
      {unit && <div className="w-20 shrink-0 text-xs text-neutral-400">{unit}</div>}
    </div>
  )
}
