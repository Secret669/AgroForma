import type { ValidationIssue } from '../api'

interface Props {
  issues: ValidationIssue[]
}

export function ValidationBanner({ issues }: Props) {
  const errors = issues.filter((i) => i.severity === 'error')
  const warnings = issues.filter((i) => i.severity === 'warning')

  if (issues.length === 0) return null

  return (
    <div className="mx-6 mt-4 space-y-2">
      {errors.map((issue) => (
        <div
          key={issue.rule_id}
          className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-md px-3 py-2 text-sm text-red-700"
        >
          <span className="mt-0.5">⛔</span>
          <span>{issue.message_uk}</span>
        </div>
      ))}
      {warnings.map((issue) => (
        <div
          key={issue.rule_id}
          className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 text-sm text-amber-700"
        >
          <span className="mt-0.5">⚠️</span>
          <span>{issue.message_uk}</span>
        </div>
      ))}
    </div>
  )
}
