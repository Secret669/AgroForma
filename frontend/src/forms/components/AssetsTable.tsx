import { fnum, fmt } from './useExtraData'

export interface AssetRow {
  [key: string]: string
  name: string
  count: string
  cost_a: string
  residual_r: string
  lifetime_n: string
  maint_pct: string
}

export function calcAssetTotals(rows: AssetRow[]): { depr: number; maint: number } {
  return rows.reduce(
    (acc, r) => {
      const a = fnum(r.cost_a), res = fnum(r.residual_r)
      const n = fnum(r.lifetime_n), cnt = fnum(r.count) || 1
      const pct = fnum(r.maint_pct)
      acc.depr  += n > 0 ? ((a - res) / n) * cnt : 0
      acc.maint += a * (pct / 100) * cnt
      return acc
    },
    { depr: 0, maint: 0 },
  )
}

interface Props {
  rows: AssetRow[]
  onChange: (rows: AssetRow[]) => void
  maintLabel?: string
  readOnly: boolean
}

const EMPTY_ROW: AssetRow = { name: '', count: '1', cost_a: '', residual_r: '', lifetime_n: '', maint_pct: '' }

export function AssetsTable({ rows, onChange, maintLabel = '% ремонту', readOnly }: Props) {
  const update = (i: number, key: keyof AssetRow, val: string) => {
    const next = rows.map((r, ri) => ri === i ? { ...r, [key]: val } : r)
    onChange(next)
  }
  const addRow  = () => onChange([...rows, { ...EMPTY_ROW }])
  const delRow  = (i: number) => onChange(rows.filter((_, ri) => ri !== i))

  const inp = (i: number, key: keyof AssetRow, wide = false) => (
    <input
      type={key === 'name' ? 'text' : 'number'}
      step="any" min="0"
      value={rows[i][key]}
      onChange={e => update(i, key, e.target.value)}
      disabled={readOnly}
      className={`w-full px-2 py-1 text-xs border-none bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-400 disabled:text-neutral-400 ${wide ? '' : 'text-right'}`}
    />
  )
  const calc = (v: number) => (
    <span className="block px-2 py-1 text-xs italic text-neutral-600 text-right">
      {v > 0 ? fmt(v, 0) : ''}
    </span>
  )

  const totals = calcAssetTotals(rows)

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-neutral-50">
            <th className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200">Назва</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[55px]">К-сть</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[90px]">Балансова A, грн</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[90px]">Залишкова R, грн</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[60px]">Строк N, рр.</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[70px]">{maintLabel}</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[90px]">Аморт./рік (авто)</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[90px]">Ремонт/рік (авто)</th>
            {!readOnly && <th className="w-[28px] border border-neutral-200" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const a = fnum(r.cost_a), res = fnum(r.residual_r)
            const n = fnum(r.lifetime_n), cnt = fnum(r.count) || 1
            const pct = fnum(r.maint_pct)
            const rowDepr  = n > 0 ? ((a - res) / n) * cnt : 0
            const rowMaint = a * (pct / 100) * cnt
            return (
              <tr key={i} className="hover:bg-neutral-50">
                <td className="border border-neutral-200 p-0">{inp(i, 'name', true)}</td>
                <td className="border border-neutral-200 p-0">{inp(i, 'count')}</td>
                <td className="border border-neutral-200 p-0">{inp(i, 'cost_a')}</td>
                <td className="border border-neutral-200 p-0">{inp(i, 'residual_r')}</td>
                <td className="border border-neutral-200 p-0">{inp(i, 'lifetime_n')}</td>
                <td className="border border-neutral-200 p-0">{inp(i, 'maint_pct')}</td>
                <td className="border border-neutral-200 p-0 bg-neutral-50">{calc(rowDepr)}</td>
                <td className="border border-neutral-200 p-0 bg-neutral-50">{calc(rowMaint)}</td>
                {!readOnly && (
                  <td className="border border-neutral-200 p-0 text-center">
                    <button onClick={() => delRow(i)}
                      className="w-full h-full px-1 py-1 text-neutral-400 hover:text-red-500 text-xs">✕</button>
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="flex items-center justify-between mt-1.5 px-0.5 flex-wrap gap-2">
        {!readOnly && (
          <button onClick={addRow}
            className="text-xs text-blue-600 hover:text-blue-800 font-medium">
            + Додати рядок
          </button>
        )}
        <div className="flex gap-6 ml-auto text-xs">
          <span className="text-neutral-600">
            Амортизація/рік:&nbsp;
            <span className="font-bold text-orange-700">{totals.depr > 0 ? fmt(totals.depr, 0) + ' грн' : '—'}</span>
          </span>
          <span className="text-neutral-600">
            Ремонт/рік:&nbsp;
            <span className="font-bold text-orange-700">{totals.maint > 0 ? fmt(totals.maint, 0) + ' грн' : '—'}</span>
          </span>
        </div>
      </div>
    </div>
  )
}
