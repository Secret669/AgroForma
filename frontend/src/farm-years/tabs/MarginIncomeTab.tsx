import { useQuery } from '@tanstack/react-query'
import { useFarmYearStore, useCurrency, useExchangeRate } from '../store'
import { farmYearsApi, type ModuleMargin } from '../api'

const MODULE_LABELS: Record<string, string> = {
  crop: 'Рослинництво',
  dairy: 'Молочна ВРХ',
  bulls: 'Бички',
  swine: 'Свині',
  poultry: 'Птахівництво',
  bees: 'Бджільництво',
}

function fmt(val: string | number | null | undefined): string {
  if (val == null) return '—'
  const n = typeof val === 'number' ? val : parseFloat(val)
  if (isNaN(n)) return '—'
  return n.toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function sumField(modules: ModuleMargin[], field: keyof ModuleMargin): number {
  return modules.reduce((acc, m) => {
    const v = m[field]
    return acc + (v != null ? parseFloat(String(v)) : 0)
  }, 0)
}

function fmtR(val: string | number | null | undefined, rate: number): string {
  if (val == null) return '—'
  const n = typeof val === 'number' ? val : parseFloat(val)
  if (isNaN(n)) return '—'
  return (n / rate).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function ModuleRow({ m, rate }: { m: ModuleMargin; rate: number }) {
  return (
    <tr className="border-b border-neutral-100 hover:bg-neutral-50">
      <td className="py-2 px-3 text-sm font-medium">{MODULE_LABELS[m.module] ?? m.module}</td>
      <td className="py-2 px-3 text-sm text-right">{fmtR(m.revenue, rate)}</td>
      <td className="py-2 px-3 text-sm text-right">{fmtR(m.variable_costs, rate)}</td>
      <td className="py-2 px-3 text-sm text-right font-medium">{fmtR(m.gm, rate)}</td>
      <td className="py-2 px-3 text-sm text-right">{fmtR(m.gm1, rate)}</td>
      <td className="py-2 px-3 text-sm text-right">{fmtR(m.gm2, rate)}</td>
      <td className="py-2 px-3 text-sm text-right">{fmtR(m.gm3, rate)}</td>
      <td className="py-2 px-3 text-sm text-right font-medium text-agro-primary">{fmtR(m.profit, rate)}</td>
    </tr>
  )
}

function CascadeRow({
  label, value, isResult = false, isDeduction = false, cur,
}: {
  label: string; value: number; isResult?: boolean; isDeduction?: boolean; cur: string
}) {
  return (
    <div className={`flex items-center justify-between px-4 py-2.5 rounded-lg ${
      isResult ? 'bg-agro-primary/10 border border-agro-primary/20' : isDeduction ? 'bg-neutral-50' : ''
    }`}>
      <span className={`text-sm ${isResult ? 'font-semibold text-agro-primary' : isDeduction ? 'text-neutral-500' : 'text-neutral-700'}`}>
        {isDeduction ? '− ' : ''}{label}
      </span>
      <span className={`text-sm font-mono ${isResult ? 'font-bold text-agro-primary' : isDeduction ? 'text-neutral-500' : 'text-neutral-700'}`}>
        {fmt(value)} {cur}
      </span>
    </div>
  )
}

export function MarginIncomeTab() {
  const farmYear = useFarmYearStore((s) => s.farmYear)
  const cur = useCurrency()
  const rate = useExchangeRate()

  const { data, isLoading } = useQuery({
    queryKey: ['margin-summary', farmYear?.id],
    queryFn: () => farmYearsApi.marginSummary(farmYear!.id),
    enabled: !!farmYear,
  })

  if (isLoading) {
    return <div className="py-12 text-center text-neutral-400">Завантаження...</div>
  }

  if (!data) {
    return <div className="py-12 text-center text-neutral-500">Немає даних</div>
  }

  const totalGm    = sumField(data.by_module, 'gm')
  const totalGm1   = sumField(data.by_module, 'gm1')
  const totalGm2   = sumField(data.by_module, 'gm2')
  const totalGm3   = sumField(data.by_module, 'gm3')
  const totalProfit = parseFloat(data.total_profit)

  const laborCost    = totalGm - totalGm1
  const depreciation = totalGm1 - totalGm2
  const landRent     = totalGm2 - totalGm3
  const taxes        = totalGm3 - totalProfit

  return (
    <div className="space-y-8 max-w-4xl">
      <h3 className="text-base font-semibold text-neutral-800">Зведений маржинальний дохід</h3>

      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-neutral-50 border-b border-neutral-200">
              <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Галузь</th>
              <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">Виручка</th>
              <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">Змінні витрати</th>
              <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">МД</th>
              <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">МД І</th>
              <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">МД ІІ</th>
              <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">МД ІІІ</th>
              <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">Прибуток</th>
            </tr>
          </thead>
          <tbody>
            {data.by_module.map((m) => (
              <ModuleRow key={m.module} m={m} rate={rate} />
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-neutral-50 border-t-2 border-neutral-300 font-semibold">
              <td className="py-2 px-3 text-sm">Разом</td>
              <td className="py-2 px-3 text-sm text-right">{fmtR(data.total_revenue, rate)}</td>
              <td className="py-2 px-3 text-sm text-right">—</td>
              <td className="py-2 px-3 text-sm text-right">{fmtR(totalGm, rate)}</td>
              <td className="py-2 px-3 text-sm text-right">{fmtR(totalGm1, rate)}</td>
              <td className="py-2 px-3 text-sm text-right">{fmtR(totalGm2, rate)}</td>
              <td className="py-2 px-3 text-sm text-right">{fmtR(totalGm3, rate)}</td>
              <td className="py-2 px-3 text-sm text-right text-agro-primary">{fmtR(totalProfit, rate)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-neutral-700 mb-3">Каскад маржинального доходу</h4>
        <div className="space-y-1.5 max-w-lg">
          <CascadeRow label="Виручка" value={parseFloat(data.total_revenue) / rate} isResult cur={cur} />
          <CascadeRow label="Змінні витрати" value={sumField(data.by_module, 'variable_costs') / rate} isDeduction cur={cur} />
          <div className="border-t border-neutral-200 my-1" />
          <CascadeRow label="МД (маржинальний дохід)" value={totalGm / rate} isResult cur={cur} />
          <CascadeRow label="Оплата праці" value={laborCost / rate} isDeduction cur={cur} />
          <div className="border-t border-neutral-200 my-1" />
          <CascadeRow label="МД І (після праці)" value={totalGm1 / rate} isResult cur={cur} />
          <CascadeRow label="Амортизація" value={depreciation / rate} isDeduction cur={cur} />
          <div className="border-t border-neutral-200 my-1" />
          <CascadeRow label="МД ІІ (після амортизації)" value={totalGm2 / rate} isResult cur={cur} />
          <CascadeRow label="Оренда землі" value={landRent / rate} isDeduction cur={cur} />
          <div className="border-t border-neutral-200 my-1" />
          <CascadeRow label="МД ІІІ (після оренди)" value={totalGm3 / rate} isResult cur={cur} />
          <CascadeRow label="Податки" value={taxes / rate} isDeduction cur={cur} />
          <div className="border-t-2 border-agro-primary my-1" />
          <CascadeRow label="Підприємницький дохід / Прибуток" value={totalProfit / rate} isResult cur={cur} />
        </div>
      </div>

      <p className="text-xs text-neutral-400">
        Дані оновлюються автоматично після кожного збереження. Всі суми в {cur}. Зберігаються в грн, конвертуються за курсом.
      </p>
    </div>
  )
}
