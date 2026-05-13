import { WaterfallChart } from '@/components/charts/WaterfallChart'

interface AnalysisTabProps {
  result?: {
    gm: string
    gm1: string
    gm2: string
    gm3: string
    profit: string
    revenue: string
    variable_costs_ha: string
  }
}

function fmt(v: string) {
  return new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 }).format(parseFloat(v))
}

export function AnalysisTab({ result }: AnalysisTabProps) {
  if (!result) {
    return (
      <div className="flex h-64 items-center justify-center text-neutral-500">
        Заповніть дані у вкладках "Загальні" та "МД" для розрахунку
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4">
      <h3 className="text-h4 font-semibold text-neutral-800">Аналіз результатів</h3>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Виручка', value: result.revenue, color: 'text-agro-secondary' },
          { label: 'МД', value: result.gm, color: 'text-agro-primary' },
          { label: 'МД-ІІІ', value: result.gm3, color: 'text-agro-primary-700' },
          { label: 'Прибуток', value: result.profit, color: parseFloat(result.profit) >= 0 ? 'text-agro-accent' : 'text-red-600' },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-lg border border-neutral-200 bg-white p-4">
            <p className="text-caption text-neutral-500">{label}</p>
            <p className={`text-h4 font-bold ${color}`}>{fmt(value)} грн</p>
          </div>
        ))}
      </div>

      <WaterfallChart
        gm={parseFloat(result.gm)}
        gm1={parseFloat(result.gm1)}
        gm2={parseFloat(result.gm2)}
        gm3={parseFloat(result.gm3)}
        profit={parseFloat(result.profit)}
      />
    </div>
  )
}
