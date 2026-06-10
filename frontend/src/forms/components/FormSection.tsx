interface FormSectionProps {
  title: string
  children: React.ReactNode
  color?: 'default' | 'blue' | 'green' | 'red' | 'amber'
}

export function FormSection({ title, children, color = 'default' }: FormSectionProps) {
  const headerColors = {
    default: 'bg-neutral-50 border-neutral-200 text-neutral-700',
    blue: 'bg-blue-50 border-blue-200 text-blue-800',
    green: 'bg-green-50 border-green-200 text-green-800',
    red: 'bg-red-50 border-red-200 text-red-800',
    amber: 'bg-amber-50 border-amber-200 text-amber-800',
  }
  return (
    <div className="border border-neutral-200 rounded-lg overflow-hidden">
      <div className={`px-4 py-2.5 border-b font-semibold text-sm ${headerColors[color]}`}>
        {title}
      </div>
      <div className="p-4 space-y-3">{children}</div>
    </div>
  )
}
