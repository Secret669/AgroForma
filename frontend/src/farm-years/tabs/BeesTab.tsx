import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useFarmYearStore, useValidationIssuesForTab, useCurrency, useExchangeRate } from '../store'
import { farmYearsApi } from '../api'
import { useAutosave } from '../useAutosave'
import { FormSection } from '@/forms/components/FormSection'
import { FormRow, CalcRow } from '@/forms/components/FormRow'
import { DynamicTable } from '@/forms/components/DynamicTable'
import { useExtraData, fnum, fmt } from '@/forms/components/useExtraData'
import type { ColDef } from '@/forms/components/DynamicTable'
import { NumericInput } from '@/forms/components/NumericInput'

const BEES_UNIT_OPTIONS = ['кг', 'г', 'шт']

function toKg(qty: number, unit: string): number {
  if (unit === 'г') return qty / 1000
  return qty // кг or шт treated as-is
}

const PRODUCT_COLS: ColDef[] = [
  { key: 'name',  label: 'Продукція',    type: 'text' },
  { key: 'unit',  label: 'Од.',          type: 'select', width: '55px', options: BEES_UNIT_OPTIONS },
  { key: 'qty',   label: 'К-сть',        type: 'number', width: '85px' },
  { key: 'price', label: 'Ціна/од.',     type: 'number', width: '85px' },
  { key: 'sum',   label: 'Сума авто',    type: 'text',   width: '100px',
    compute: (r) => fnum(r.qty) > 0 && fnum(r.price) > 0 ? fmt(fnum(r.qty) * fnum(r.price), 0) : '—' },
]

const DEFAULT_PRODUCTS = [
  { name: 'Мед товарний', unit: 'кг', qty: '1000', price: '' },
  { name: 'Прополіс',     unit: 'г',  qty: '500',  price: '' },
  { name: 'Пилок',        unit: 'кг', qty: '40',   price: '' },
]

const HONEY_TYPES = ['Липовий', 'Акацієвий', 'Соняшниковий', 'Гречаний', 'Різнотрав\'я', 'Ріпаковий']
const BREEDS     = ['Карніка', 'Українська степова', 'Карпатська', 'Італійська', 'Бакфаст']
const HIVE_TYPES = ['Дадан', 'Корпусний', 'Лежак', 'Багатокорпусний']

function ni(v: string, fn: (s: string) => void, dis: boolean) {
  return <NumericInput value={v} onChange={fn} disabled={dis} />
}

function ti(v: string, fn: (s: string) => void, dis: boolean) {
  return (
    <input type="text" value={v} onChange={e => fn(e.target.value)} disabled={dis}
      className="w-full border border-neutral-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-neutral-50" />
  )
}

function sel(v: string, opts: string[], fn: (s: string) => void, dis: boolean) {
  return (
    <select value={v} onChange={e => fn(e.target.value)} disabled={dis}
      className="w-full border border-neutral-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-neutral-50 bg-white">
      <option value="">— оберіть —</option>
      {opts.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

function dstuBadge(ok: boolean | null) {
  if (ok === null) return <span className="text-neutral-400 text-xs">— не оцінено</span>
  return ok
    ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded px-2 py-0.5">✓ Відповідає</span>
    : <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded px-2 py-0.5">✗ Не відповідає</span>
}

export function BeesTab() {
  const farmYear   = useFarmYearStore((s) => s.farmYear)
  const issues     = useValidationIssuesForTab('bees')
  const cur        = useCurrency()
  const rate       = useExchangeRate()
  const isReadOnly = farmYear?.status === 'final'
  const [initialized, setInitialized] = useState(false)

  const { data: savedData } = useQuery({
    queryKey: ['farm-year-data', farmYear?.id],
    queryFn:  () => farmYearsApi.data(farmYear!.id),
    enabled:  !!farmYear?.id,
  })

  const { extra, setExtra, get, setField, getRows, setRows } = useExtraData(
    savedData?.bees?.extra_data as Record<string, unknown> | null | undefined,
  )

  useEffect(() => {
    if (savedData === undefined || initialized) return
    const ed = savedData?.bees?.extra_data as Record<string, unknown> | null
    if (ed) setExtra(ed)
    setInitialized(true)
  }, [savedData, initialized, setExtra])

  const f  = (key: string, def = '') => get(key, def)
  const sf = (key: string) => (v: string) => setField(key, v)

  const families = fnum(f('families'))

  // Ensure unit field for rows saved before unit selector was added
  const products = getRows('products', DEFAULT_PRODUCTS).map(r => ({ unit: 'кг', ...r })) as Record<string, string>[]
  const prodRevTotal = products.reduce((sum, r) => sum + fnum(r.qty) * fnum(r.price), 0)
  const subsidy      = fnum(f('subsidy'))
  const revTotal     = prodRevTotal + subsidy

  const varPerFamily =
    fnum(f('feeding', '250')) + fnum(f('vetB', '180')) +
    fnum(f('transp', '120')) + fnum(f('invent', '200')) +
    fnum(f('mkt', '150'))    + fnum(f('otherB', '100'))
  const varTotal = varPerFamily * families

  const md       = revTotal - varTotal
  const mdFamily = families > 0 ? md / families : 0

  // ДСТУ 4497:2005 quality checks
  const qMoist = fnum(f('q_moist'))
  const qDiast = fnum(f('q_diast'))
  const qAcid  = fnum(f('q_acid'))
  const qHmf   = fnum(f('q_hmf'))
  const qAb    = f('q_ab')
  const hasQ   = qMoist > 0 || qDiast > 0 || qAcid > 0 || qHmf > 0
  const dstuOk  = hasQ
    ? qMoist > 0 && qMoist <= 21 && qDiast >= 8 && qAcid > 0 && qAcid <= 50 && qHmf > 0 && qHmf <= 25 && qAb !== 'Виявлено'
    : null
  const exportOk = hasQ ? (dstuOk === true && qDiast >= 14) : null

  const { status, lastSavedAt } = useAutosave({
    data: extra,
    enabled: !!farmYear && !isReadOnly && initialized,
    saveFn: async () => {
      const prods = getRows('products', DEFAULT_PRODUCTS) as Record<string, string>[]
      const honey = prods.find(r => r.name?.toLowerCase().includes('мед'))
      const honeyQtyKg = honey ? toKg(fnum(honey.qty), honey.unit ?? 'кг') : 0
      const honeyPriceKg = honey
        ? (honey.unit === 'г' ? fnum(honey.price) * 1000 : fnum(honey.price))
        : 0
      return farmYearsApi.save(farmYear!.id, {
        bees: {
          colonies_count:        families || null,
          honey_yield_kg_colony: honeyQtyKg > 0 && families > 0 ? honeyQtyKg / families : null,
          honey_price_kg:        honeyPriceKg || null,
          sugar_cost_colony:     fnum(f('feeding', '250')) || null,
          vet_cost_colony:       fnum(f('vetB', '180')) || null,
          packaging_cost_colony: fnum(f('invent', '200')) || null,
          other_variable_cost_colony: fnum(f('transp', '120')) + fnum(f('mkt', '150')) + fnum(f('otherB', '100')) || null,
          moisture_pct:   qMoist || null,
          diastase_number: qDiast || null,
          acidity_meq_kg: qAcid || null,
          hmf_mg_kg:       qHmf || null,
          extra_data: extra,
        } as Record<string, unknown>,
      })
    },
  })

  return (
    <div className="max-w-4xl space-y-4 p-4">
      <div className="flex items-center gap-2 text-xs text-neutral-400">
        {!initialized && <span>Завантаження...</span>}
        {initialized && status === 'saving' && <span>Збереження...</span>}
        {initialized && status === 'saved' && lastSavedAt && (
          <span>Збережено о {lastSavedAt.toLocaleTimeString('uk')}</span>
        )}
        {initialized && status === 'error' && <span className="text-red-500">Помилка збереження</span>}
      </div>
      {issues.map((issue) => (
        <div key={issue.rule_id} className={`px-3 py-2 rounded text-sm ${
          issue.severity === 'error' ? 'bg-red-50 text-red-700 border border-red-200'
            : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
          {issue.message_uk}
        </div>
      ))}

      <div className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded px-3 py-2">
        🔗 Вердикт відповідності ДСТУ 4497:2005 формується автоматично
      </div>

      <FormSection title="🍯 Параметри пасіки" color="blue">
        <FormRow label="Бджолосімей" unit="сімей">{ni(f('families'), sf('families'), isReadOnly)}</FormRow>
        <FormRow label="Рік заснування">{ni(f('founded'), sf('founded'), isReadOnly)}</FormRow>
        <FormRow label="Порода">{sel(f('breed'), BREEDS, sf('breed'), isReadOnly)}</FormRow>
        <FormRow label="Тип вуликів">{sel(f('hive_type'), HIVE_TYPES, sf('hive_type'), isReadOnly)}</FormRow>
        <FormRow label="Кочівка">{sel(f('migration'), ['ні', 'так'], sf('migration'), isReadOnly)}</FormRow>
      </FormSection>

      <FormSection title="💰 Валова виручка (пасіка/рік)" color="green">
        <p className="text-xs text-neutral-500 mb-2">Загальний обсяг продукції пасіки за рік.</p>
        <DynamicTable
          columns={PRODUCT_COLS}
          rows={products}
          onChange={(rows) => setRows('products', rows)}
          addLabel="+ Продукт"
          defaultRow={{ name: '', unit: 'кг', qty: '', price: '' }}
          readOnly={isReadOnly}
        />
        <FormRow label="Субсидії" unit={cur}>{ni(f('subsidy'), sf('subsidy'), isReadOnly)}</FormRow>
        <CalcRow label="Виручка, всього (авто)" value={revTotal > 0 ? fmt(revTotal / rate, 0) : '—'} unit={cur} highlight />
      </FormSection>

      <FormSection title="💸 Змінні витрати (на 1 сім'ю/р)" color="default">
        <FormRow label="Підгодівля" unit={`${cur}/сім'ю`}>{ni(f('feeding', '250'), sf('feeding'), isReadOnly)}</FormRow>
        <FormRow label="Ветеринарія" unit={`${cur}/сім'ю`}>{ni(f('vetB', '180'), sf('vetB'), isReadOnly)}</FormRow>
        <FormRow label="Кочівка (транспорт)" unit={`${cur}/сім'ю`}>{ni(f('transp', '120'), sf('transp'), isReadOnly)}</FormRow>
        <FormRow label="Інвентар, тара" unit={`${cur}/сім'ю`}>{ni(f('invent', '200'), sf('invent'), isReadOnly)}</FormRow>
        <FormRow label="Маркетинг" unit={`${cur}/сім'ю`}>{ni(f('mkt', '150'), sf('mkt'), isReadOnly)}</FormRow>
        <FormRow label="Інші прямі" unit={`${cur}/сім'ю`}>{ni(f('otherB', '100'), sf('otherB'), isReadOnly)}</FormRow>
        <CalcRow label="Змінні по пасіці (авто)" value={varTotal > 0 ? fmt(varTotal / rate, 0) : '—'} unit={`${cur} (× ${families > 0 ? families : '?'} сімей)`} highlight />
        <CalcRow label="МД практичний (авто)" value={fmt(md / rate, 0)} unit={cur} />
        <CalcRow label="МД на 1 сім'ю (авто)" value={families > 0 ? fmt(mdFamily / rate, 0) : '—'} unit={`${cur}/сім'ю`} />
      </FormSection>

      <FormSection title="🔬 Контроль якості меду (ДСТУ 4497:2005)" color="amber">
        <p className="text-xs text-neutral-500 mb-2">Авто-вердикт наживо.</p>
        <FormRow label="Тип меду">{sel(f('q_type'), HONEY_TYPES, sf('q_type'), isReadOnly)}</FormRow>
        <FormRow label="Дата аналізу">{ti(f('q_date'), sf('q_date'), isReadOnly)}</FormRow>
        <FormRow label="Лабораторія">{ti(f('q_lab'), sf('q_lab'), isReadOnly)}</FormRow>
        <FormRow label="Вологість" unit="% (≤ 21)">{ni(f('q_moist'), sf('q_moist'), isReadOnly)}</FormRow>
        <FormRow label="Діастазне число" unit="од. (≥ 8)">{ni(f('q_diast'), sf('q_diast'), isReadOnly)}</FormRow>
        <FormRow label="Кислотність" unit="мекв/кг (≤ 50)">{ni(f('q_acid'), sf('q_acid'), isReadOnly)}</FormRow>
        <FormRow label="HMF" unit="мг/кг (≤ 25)">{ni(f('q_hmf'), sf('q_hmf'), isReadOnly)}</FormRow>
        <FormRow label="Антибіотики">{sel(f('q_ab'), ['Не виявлено', 'Виявлено'], sf('q_ab'), isReadOnly)}</FormRow>
        <div className="mt-3 pt-3 border-t border-neutral-200 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-neutral-600 font-medium">Відповідність ДСТУ 4497:2005</span>
            {dstuBadge(dstuOk)}
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-neutral-600 font-medium">Експортна придатність (діастаза ≥ 14)</span>
            {dstuBadge(exportOk)}
          </div>
        </div>
      </FormSection>

    </div>
  )
}
