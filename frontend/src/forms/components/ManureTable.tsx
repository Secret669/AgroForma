import { fnum, fmt } from './useExtraData'

export interface ManureDefaults {
  n_kg: string; n_eff: string
  p_kg: string; p_eff: string
  k_kg: string; k_eff: string
}

// Fields stored inside VData for each variant
export interface ManureFields {
  n_kg: string; n_eff: string; n_price: string
  p_kg: string; p_eff: string; p_price: string
  k_kg: string; k_eff: string; k_price: string
}

export function calcManureTotal(fields: Partial<ManureFields>, defs: ManureDefaults, lu: number): number {
  const nKg = fnum(fields.n_kg ?? defs.n_kg); const nEff = fnum(fields.n_eff ?? defs.n_eff)
  const pKg = fnum(fields.p_kg ?? defs.p_kg); const pEff = fnum(fields.p_eff ?? defs.p_eff)
  const kKg = fnum(fields.k_kg ?? defs.k_kg); const kEff = fnum(fields.k_eff ?? defs.k_eff)
  return nKg * nEff * lu * fnum(fields.n_price ?? '')
       + pKg * pEff * lu * fnum(fields.p_price ?? '')
       + kKg * kEff * lu * fnum(fields.k_price ?? '')
}

interface Props {
  fields: Partial<ManureFields>
  defaults: ManureDefaults
  lu: number
  normUnit?: string   // e.g. 'УГ' | 'гол.'
  readOnly: boolean
  onChange: (key: keyof ManureFields, val: string) => void
}

export function ManureTable({ fields, defaults, lu, normUnit = 'УГ', readOnly, onChange }: Props) {
  const inp = (key: keyof ManureFields, def: string) => (
    <input type="number" step="any" min="0"
      value={fields[key] ?? def}
      onChange={e => onChange(key, e.target.value)}
      disabled={readOnly}
      className="w-full px-2 py-1 text-xs border-none bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-400 disabled:text-neutral-400"
    />
  )
  const calc = (v: number) => (
    <span className="block px-2 py-1 text-xs italic text-neutral-600">{v > 0 ? fmt(v, 3) : ''}</span>
  )

  const rows: Array<{
    label: string
    kKey: keyof ManureFields; kDef: string
    eKey: keyof ManureFields; eDef: string
    pKey: keyof ManureFields
    effQty: number; val: number
  }> = [
    {
      label: 'N (азот)',
      kKey: 'n_kg', kDef: defaults.n_kg, eKey: 'n_eff', eDef: defaults.n_eff, pKey: 'n_price',
      effQty: fnum(fields.n_kg ?? defaults.n_kg) * fnum(fields.n_eff ?? defaults.n_eff) * lu,
      val:    fnum(fields.n_kg ?? defaults.n_kg) * fnum(fields.n_eff ?? defaults.n_eff) * lu * fnum(fields.n_price ?? ''),
    },
    {
      label: 'P₂O₅ (фосфор)',
      kKey: 'p_kg', kDef: defaults.p_kg, eKey: 'p_eff', eDef: defaults.p_eff, pKey: 'p_price',
      effQty: fnum(fields.p_kg ?? defaults.p_kg) * fnum(fields.p_eff ?? defaults.p_eff) * lu,
      val:    fnum(fields.p_kg ?? defaults.p_kg) * fnum(fields.p_eff ?? defaults.p_eff) * lu * fnum(fields.p_price ?? ''),
    },
    {
      label: 'K₂O (калій)',
      kKey: 'k_kg', kDef: defaults.k_kg, eKey: 'k_eff', eDef: defaults.k_eff, pKey: 'k_price',
      effQty: fnum(fields.k_kg ?? defaults.k_kg) * fnum(fields.k_eff ?? defaults.k_eff) * lu,
      val:    fnum(fields.k_kg ?? defaults.k_kg) * fnum(fields.k_eff ?? defaults.k_eff) * lu * fnum(fields.k_price ?? ''),
    },
  ]
  const total = rows.reduce((s, r) => s + r.val, 0)

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-neutral-50">
            <th className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200">Речовина</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[80px]">кг/{normUnit}</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[55px]">Еф.</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[90px]">Ефект. кг (авто)</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[75px]">Ціна/кг</th>
            <th className="px-2 py-1.5 font-medium text-neutral-500 border border-neutral-200 w-[85px]">Вартість (авто)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.label} className="hover:bg-neutral-50">
              <td className="border border-neutral-200 px-2 py-1 font-medium">{r.label}</td>
              <td className="border border-neutral-200 p-0">{inp(r.kKey, r.kDef)}</td>
              <td className="border border-neutral-200 p-0">{inp(r.eKey, r.eDef)}</td>
              <td className="border border-neutral-200 p-0 bg-neutral-50">{calc(r.effQty)}</td>
              <td className="border border-neutral-200 p-0">{inp(r.pKey, '')}</td>
              <td className="border border-neutral-200 p-0 bg-neutral-50">{calc(r.val)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-between items-center mt-1.5 px-0.5">
        <span className="text-xs font-semibold text-neutral-600">Вартість гною, всього (авто)</span>
        <span className="text-sm font-bold text-green-700">{total > 0 ? fmt(total) + ' грн' : '—'}</span>
      </div>
    </div>
  )
}
