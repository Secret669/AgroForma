import { useEffect, useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useFarmYearStore, useValidationIssuesForTab, useCurrency, useExchangeRate } from '../store'
import { farmYearsApi } from '../api'
import { useAutosave } from '../useAutosave'
import { FormSection } from '@/forms/components/FormSection'
import { FormRow, CalcRow } from '@/forms/components/FormRow'
import { DynamicTable } from '@/forms/components/DynamicTable'
import { useExtraData, fnum, fmt } from '@/forms/components/useExtraData'
import type { ColDef } from '@/forms/components/DynamicTable'
import { ManureTable, calcManureTotal } from '@/forms/components/ManureTable'
import type { ManureFields } from '@/forms/components/ManureTable'
import { NumericInput } from '@/forms/components/NumericInput'

const FEED_COLS: ColDef[] = [
  { key: 'name',  label: 'Корм',             type: 'text' },
  { key: 'src',   label: 'Джерело',          type: 'select', options: ['покупний', 'власний'], width: '100px' },
  { key: 'qty',   label: 'К-сть/гол. (кг)',  type: 'number', width: '105px' },
  { key: 'mj',    label: 'МДж/кг',           type: 'number', width: '72px' },
  { key: 'price', label: 'Ціна (ринок)',     type: 'number', width: '90px' },
  { key: 'sum',   label: 'Сума авто',        type: 'text',   width: '90px',
    compute: (r) => r.src === 'власний' ? '<собів.>' :
      (fnum(r.qty) > 0 && fnum(r.price) > 0 ? fmt(fnum(r.qty) * fnum(r.price), 0) : '—') },
]

const DEFAULT_FEEDS = [
  { name: 'Гровер',  src: 'покупний', qty: '120', mj: '13.2', price: '' },
  { name: 'Фінішер', src: 'покупний', qty: '150', mj: '13',   price: '' },
]

const MANURE_DEFS = { n_kg: '3.6', n_eff: '0.6', p_kg: '2.0', p_eff: '1.0', k_kg: '2.8', k_eff: '1.0' }

function matchPool(name: string, pool: Record<string, number>): number | null {
  const fn = (name ?? '').toLowerCase().trim()
  if (!fn) return null
  if (pool[fn] != null) return pool[fn]
  for (const [pn, cost] of Object.entries(pool)) {
    if (fn.includes(pn) || pn.includes(fn)) return cost
  }
  return null
}

function calcFeedCosts(feeds: Record<string, string>[], heads: number, pool: Record<string, number>) {
  let own = 0, buy = 0
  for (const f of feeds) {
    const qty = fnum(f.qty)
    if (qty === 0 || heads === 0) continue
    if (f.src === 'власний') {
      const cpt = matchPool(f.name ?? '', pool)
      own += cpt != null ? qty / 1000 * cpt * heads : qty * fnum(f.price) * heads
    } else {
      buy += qty * fnum(f.price) * heads
    }
  }
  return { own, buy, total: own + buy }
}

function headsFor(keywords: string[], livestock: Record<string, string>[]): number {
  return livestock.reduce((sum, r) => {
    const sp = (r.species ?? '').toLowerCase()
    return keywords.some(k => sp.includes(k)) ? sum + fnum(r.heads) : sum
  }, 0)
}

function ni(v: string, fn: (s: string) => void, dis: boolean) {
  return <NumericInput value={v} onChange={fn} disabled={dis} />
}

export function SwineTab() {
  const farmYear   = useFarmYearStore((s) => s.farmYear)
  const issues     = useValidationIssuesForTab('swine')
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
    savedData?.swine?.extra_data as Record<string, unknown> | null | undefined,
  )

  useEffect(() => {
    if (savedData === undefined || initialized) return
    const ed = savedData?.swine?.extra_data as Record<string, unknown> | null
    if (ed) setExtra(ed)
    setInitialized(true)
  }, [savedData, initialized, setExtra])

  const f  = (key: string, def = '') => get(key, def)
  const sf = (key: string) => (v: string) => setField(key, v)

  const fodderPool = useMemo<Record<string, number>>(() => {
    const rows = ((savedData?.crop?.extra_data as Record<string, unknown> | undefined)?.fodder ?? []) as Record<string, string>[]
    const pool: Record<string, number> = {}
    for (const r of rows) {
      const name = (r.name ?? '').toLowerCase().trim()
      const cost = fnum(r.cost)
      if (name && cost > 0) pool[name] = cost
    }
    return pool
  }, [savedData?.crop?.extra_data])

  const livestock = useMemo(() => {
    const gEd = savedData?.general?.extra_data as Record<string, unknown> | null | undefined
    return ((gEd?.livestock_plan ?? []) as Record<string, string>[])
  }, [savedData?.general?.extra_data])

  const heads = useMemo(() => headsFor(['свин'], livestock), [livestock])

  const wS      = fnum(f('wS', '25'))
  const wE      = fnum(f('wE', '110'))
  const daysFat = fnum(f('daysFat', '105'))
  const daysSan = fnum(f('daysSan', '5'))
  const gain    = wE - wS
  const cyc     = daysFat + daysSan
  const turns   = cyc > 0 ? 365 / cyc : 0
  const mktW    = wE * (fnum(f('yield', '79')) / 100)
  const lu      = (wS + wE) / 2 / 500

  const manureFields: Partial<ManureFields> = {
    n_kg: f('n_kg', '3.6'), n_eff: f('n_eff', '0.6'), n_price: f('n_price'),
    p_kg: f('p_kg', '2.0'), p_eff: f('p_eff', '1.0'), p_price: f('p_price'),
    k_kg: f('k_kg', '2.8'), k_eff: f('k_eff', '1.0'), k_price: f('k_price'),
  }
  const totalLU     = lu * heads
  const manureTotal = calcManureTotal(manureFields, MANURE_DEFS, totalLU)

  const saleRev    = mktW * heads * fnum(f('price'))
  const subsTotal  = fnum(f('subsidy')) * heads
  const prodRevTotal = saleRev + subsTotal
  const grossTotal   = prodRevTotal + manureTotal

  const feeds = getRows('feeds', DEFAULT_FEEDS) as Record<string, string>[]
  const fc    = calcFeedCosts(feeds, heads, fodderPool)

  // For swine, piglet cost is per head; vet/serv/mech/other are total enterprise costs (prototype)
  const varCosts =
    fnum(f('piglet', '2200')) * heads +
    fnum(f('vet', '15000')) + fnum(f('serv', '5000')) +
    fnum(f('mech', '18000')) + fnum(f('other', '4000')) +
    fc.total
  const md     = grossTotal - varCosts
  const mdHead = heads > 0 ? md / heads : 0

  const { status, lastSavedAt } = useAutosave({
    data: extra,
    enabled: !!farmYear && !isReadOnly && initialized,
    saveFn: async () => farmYearsApi.save(farmYear!.id, {
      swine: {
        pigs_count:           heads || null,
        avg_weight_start_kg:  wS || null,
        avg_weight_end_kg:    wE || null,
        pork_price_kg:        fnum(f('price')) || null,
        feed_cost_head:       heads > 0 ? fc.total / heads : null,
        vet_cost_total:       fnum(f('vet', '15000')) || null,
        piglet_cost_head:     fnum(f('piglet', '2200')) || null,
        other_variable_cost_total: fnum(f('serv', '5000')) + fnum(f('mech', '18000')) + fnum(f('other', '4000')) || null,
        extra_data: extra,
      } as Record<string, unknown>,
    }),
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
        🔗 Поголів'я ({heads} гол.) зі «Загальної» · гній → зменшує витрати на добрива рослинництва
      </div>

      <FormSection title="🐷 Виробничі показники" color="blue">
        <FormRow label="Вага поросяти" unit="кг">{ni(f('wS', '25'), sf('wS'), isReadOnly)}</FormRow>
        <FormRow label="Вага реалізації" unit="кг">{ni(f('wE', '110'), sf('wE'), isReadOnly)}</FormRow>
        <CalcRow label="Приріст (авто)" value={gain > 0 ? fmt(gain, 0) : '—'} unit="кг" />
        <FormRow label="Тривалість відгодівлі" unit="днів">{ni(f('daysFat', '105'), sf('daysFat'), isReadOnly)}</FormRow>
        <FormRow label="Санітарний перерив" unit="днів">{ni(f('daysSan', '5'), sf('daysSan'), isReadOnly)}</FormRow>
        <CalcRow label="Циклів/рік (авто)" value={turns > 0 ? fmt(turns, 2) : '—'} unit="об./рік" />
        <FormRow label="Вихід туші" unit="%">{ni(f('yield', '79'), sf('yield'), isReadOnly)}</FormRow>
        <CalcRow label="Товарна маса/гол (авто)" value={mktW > 0 ? fmt(mktW, 1) : '—'} unit="кг" />
      </FormSection>

      <FormSection title="💰 Виручка (+ органічні добрива)" color="green">
        <CalcRow label="Поголів'я (зі «Загальної»)" value={fmt(heads, 0)} unit="гол." />
        <FormRow label="Ціна реалізації" unit={`${cur}/кг ЖМ`}>{ni(f('price'), sf('price'), isReadOnly)}</FormRow>
        <FormRow label="Субсидії" unit={`${cur}/гол.`}>{ni(f('subsidy'), sf('subsidy'), isReadOnly)}</FormRow>
        <CalcRow label="Виручка від продажу (авто)" value={prodRevTotal > 0 ? fmt(prodRevTotal / rate) : '—'} unit={cur} />
        <p className="text-xs font-semibold text-green-700 mt-2">♻️ Вартість органічних добрив (N/P/K)</p>
        <ManureTable
          fields={manureFields}
          defaults={MANURE_DEFS}
          lu={totalLU}
          normUnit="УГ"
          onChange={(key, val) => setField(key, val)}
          readOnly={isReadOnly}
        />
        <CalcRow label="Вартість гною N/P/K (авто)" value={manureTotal > 0 ? fmt(manureTotal / rate) : '—'} unit={cur} />
        <CalcRow label="Виручка, всього (авто)" value={grossTotal > 0 ? fmt(grossTotal / rate) : '—'} unit={cur} highlight />
      </FormSection>

      <FormSection title="🌾 Корми — баланс власні/покупні" color="amber">
        <p className="text-xs text-neutral-500 mb-2">«Власний» → з пулу рослинництва за собівартістю. «Покупний» → ринкова ціна. К-сть у кг/гол.</p>
        <DynamicTable
          columns={FEED_COLS}
          rows={feeds}
          onChange={(rows) => setRows('feeds', rows)}
          addLabel="+ Корм"
          defaultRow={{ name: '', src: 'покупний', qty: '', mj: '', price: '' }}
          readOnly={isReadOnly}
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <CalcRow label="Власні корми (собів.) авто" value={fc.own > 0 ? fmt(fc.own / rate, 0) : '—'} unit={cur} />
          <CalcRow label="Покупні корми (авто)" value={fc.buy > 0 ? fmt(fc.buy / rate, 0) : '—'} unit={cur} />
        </div>
        <CalcRow label="Корми, всього (авто)" value={fc.total > 0 ? fmt(fc.total / rate, 0) : '—'} unit={cur} />
      </FormSection>

      <FormSection title="💸 Пропорційно-змінні витрати" color="default">
        <CalcRow label="Корми (з балансу вище) авто" value={fc.total > 0 ? fmt(fc.total / rate, 0) : '—'} unit={cur} />
        <FormRow label="Закупівля поросяти" unit={`${cur}/гол.`}>{ni(f('piglet', '2200'), sf('piglet'), isReadOnly)}</FormRow>
        <p className="text-xs text-neutral-400 mt-1 mb-0.5">Загальногосподарські витрати (всього по галузі):</p>
        <FormRow label="Ветеринарія" unit={cur}>{ni(f('vet', '15000'), sf('vet'), isReadOnly)}</FormRow>
        <FormRow label="Послуги підрядників" unit={cur}>{ni(f('serv', '5000'), sf('serv'), isReadOnly)}</FormRow>
        <FormRow label="Власна механізація" unit={cur}>{ni(f('mech', '18000'), sf('mech'), isReadOnly)}</FormRow>
        <FormRow label="Інші прямі" unit={cur}>{ni(f('other', '4000'), sf('other'), isReadOnly)}</FormRow>
        <CalcRow label="Змінні витрати, всього (авто)" value={varCosts > 0 ? fmt(varCosts / rate, 0) : '—'} unit={cur} highlight />
        <CalcRow label="МД практичний (авто)" value={fmt(md / rate, 0)} unit={cur} />
        <CalcRow label="МД на 1 голову (авто)" value={heads > 0 ? fmt(mdHead / rate, 0) : '—'} unit={`${cur}/гол.`} />
      </FormSection>

    </div>
  )
}
