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
  { name: 'Силос кукурудзяний', src: 'власний',  qty: '60', mj: '2.6', price: '' },
  { name: 'Комбікорм',          src: 'покупний', qty: '22', mj: '11',  price: '' },
  { name: 'Соєвий шрот',        src: 'покупний', qty: '6',  mj: '13',  price: '' },
]

const MANURE_DEFS = { n_kg: '81.4', n_eff: '0.55', p_kg: '33.0', p_eff: '1.0', k_kg: '60.0', k_eff: '1.0' }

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

function unitSel(value: string, options: string[], onChange: (v: string) => void, disabled: boolean) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} disabled={disabled}
      className="text-xs border border-neutral-200 rounded px-1 py-0.5 bg-white text-neutral-500 focus:outline-none focus:ring-1 focus:ring-blue-400 disabled:bg-neutral-50">
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

export function DairyTab() {
  const farmYear   = useFarmYearStore((s) => s.farmYear)
  const issues     = useValidationIssuesForTab('dairy')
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
    savedData?.dairy?.extra_data as Record<string, unknown> | null | undefined,
  )

  useEffect(() => {
    if (savedData === undefined || initialized) return
    const ed = savedData?.dairy?.extra_data as Record<string, unknown> | null
    if (ed) setExtra(ed)
    setInitialized(true)
  }, [savedData, initialized, setExtra])

  const f = (key: string, def = '') => get(key, def)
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

  const heads = useMemo(() => headsFor(['коров', 'дій'], livestock), [livestock])

  const lw      = fnum(f('lw', '600'))
  const lu      = lw > 0 ? lw / 500 : 0
  const replace = fnum(f('lifespan', '4.5')) > 0 ? 100 / fnum(f('lifespan', '4.5')) : 0
  const calvPerCow = fnum(f('calvInt', '385')) > 0 ? 365 / fnum(f('calvInt', '385')) : 0
  const calvSurv   = calvPerCow * (1 - fnum(f('calfLoss', '4')) / 100)

  const manureFields: Partial<ManureFields> = {
    n_kg: f('n_kg', '81.4'), n_eff: f('n_eff', '0.55'), n_price: f('n_price'),
    p_kg: f('p_kg', '33.0'), p_eff: f('p_eff', '1.0'),  p_price: f('p_price'),
    k_kg: f('k_kg', '60.0'), k_eff: f('k_eff', '1.0'),  k_price: f('k_price'),
  }
  const totalLU    = lu * heads
  const manureTotal = calcManureTotal(manureFields, MANURE_DEFS, totalLU)

  const milkUnit = f('milk_unit', 'кг')

  const milkR  = fnum(f('milkYr', '7500')) * fnum(f('milkPrice'))
  const calfR  = calvSurv * fnum(f('calfPrice'))
  const cullR  = replace / 100 * lw * (fnum(f('cullYield', '55')) / 100) * fnum(f('cullPrice'))
  const prodRevPerCow = milkR + calfR + cullR + fnum(f('subsidy'))
  const prodRevTotal  = prodRevPerCow * heads
  const grossTotal    = prodRevTotal + manureTotal

  const feeds = getRows('feeds', DEFAULT_FEEDS) as Record<string, string>[]
  const fc    = calcFeedCosts(feeds, heads, fodderPool)

  const otherPerHead =
    fnum(f('heifer', '8500')) + fnum(f('milkMech', '4200')) + fnum(f('feedMech', '2100')) +
    fnum(f('vent', '1200'))   + fnum(f('manMech', '1800'))  + fnum(f('vet', '3500'))       +
    fnum(f('energy', '2600')) + fnum(f('insem', '1400'))    + fnum(f('insureC', '900'))    +
    fnum(f('otherC', '600'))
  const varCosts = otherPerHead * heads + fc.total
  const md       = grossTotal - varCosts
  const mdHead   = heads > 0 ? md / heads : 0

  const { status, lastSavedAt } = useAutosave({
    data: extra,
    enabled: !!farmYear && !isReadOnly && initialized,
    saveFn: async () => farmYearsApi.save(farmYear!.id, {
      dairy: {
        cows_count:             heads || null,
        milk_yield_kg:          fnum(f('milkYr', '7500')) || null,
        milk_fat_pct:           fnum(f('fat', '4.1')) || null,
        milk_price_kg:          fnum(f('milkPrice')) || null,
        culled_cows_count:      replace > 0 ? Math.round(replace / 100 * heads) : null,
        culled_cow_price:       fnum(f('cullPrice')) || null,
        calves_sold:            calvSurv > 0 ? Math.round(calvSurv * heads) : null,
        calf_price:             fnum(f('calfPrice')) || null,
        feed_cost_cow:          heads > 0 ? fc.total / heads : null,
        vet_cost_cow:           fnum(f('vet', '3500')) || null,
        insemination_cost_cow:  fnum(f('insem', '1400')) || null,
        other_variable_cost_cow: fnum(f('milkMech', '4200')) + fnum(f('feedMech', '2100')) +
          fnum(f('vent', '1200')) + fnum(f('manMech', '1800')) + fnum(f('energy', '2600')) +
          fnum(f('insureC', '900')) + fnum(f('otherC', '600')) || null,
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
        🔗 Поголів'я ({heads} гол.) зі «Загальної» · гній → зменшує витрати на добрива рослинництва · власні корми за собівартістю з рослинництва
      </div>

      <FormSection title="🐄 Виробничі показники" color="blue">
        <FormRow label="Жива маса" unit="кг">{ni(f('lw', '600'), sf('lw'), isReadOnly)}</FormRow>
        <CalcRow label="УГ (авто)" value={fmt(lu, 2)} unit="УГ" />
        <FormRow label="Термін використання" unit="років">{ni(f('lifespan', '4.5'), sf('lifespan'), isReadOnly)}</FormRow>
        <CalcRow label="Ремонт поголів'я (авто)" value={fmt(replace, 1)} unit="%/рік" />
        <FormRow label="Міжотельний період" unit="днів">{ni(f('calvInt', '385'), sf('calvInt'), isReadOnly)}</FormRow>
        <FormRow label="Падіж телят" unit="%">{ni(f('calfLoss', '4'), sf('calfLoss'), isReadOnly)}</FormRow>
        <FormRow label="Молочна продуктивність"
          unit={unitSel(milkUnit, ['кг', 'л'], v => setField('milk_unit', v), isReadOnly)}>
          {ni(f('milkYr', '7500'), sf('milkYr'), isReadOnly)}
        </FormRow>
        <FormRow label="Жирність" unit="%">{ni(f('fat', '4.1'), sf('fat'), isReadOnly)}</FormRow>
        <FormRow label="Білок" unit="%">{ni(f('prot', '3.6'), sf('prot'), isReadOnly)}</FormRow>
      </FormSection>

      <FormSection title="💰 Виручка (+ органічні добрива)" color="green">
        <CalcRow label="Поголів'я (зі «Загальної»)" value={fmt(heads, 0)} unit="гол." />
        <FormRow label="Ціна молока" unit={`${cur}/${milkUnit}`}>{ni(f('milkPrice'), sf('milkPrice'), isReadOnly)}</FormRow>
        <FormRow label="Ціна теляти" unit={`${cur}/гол.`}>{ni(f('calfPrice'), sf('calfPrice'), isReadOnly)}</FormRow>
        <FormRow label="Вихід вибракуваних" unit="%">{ni(f('cullYield', '55'), sf('cullYield'), isReadOnly)}</FormRow>
        <FormRow label="Ціна вибракуваної" unit={`${cur}/кг ЖМ`}>{ni(f('cullPrice'), sf('cullPrice'), isReadOnly)}</FormRow>
        <FormRow label="Субсидії" unit={cur}>{ni(f('subsidy'), sf('subsidy'), isReadOnly)}</FormRow>
        <CalcRow label="Виручка від продукції (авто)" value={prodRevTotal > 0 ? fmt(prodRevTotal / rate) : '—'} unit={cur} />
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
        <FormRow label="Нетель (ремонт поголів'я)" unit={`${cur}/гол.`}>{ni(f('heifer', '8500'), sf('heifer'), isReadOnly)}</FormRow>
        <FormRow label="Доїльна установка" unit={`${cur}/гол.`}>{ni(f('milkMech', '4200'), sf('milkMech'), isReadOnly)}</FormRow>
        <FormRow label="Роздавання кормів" unit={`${cur}/гол.`}>{ni(f('feedMech', '2100'), sf('feedMech'), isReadOnly)}</FormRow>
        <FormRow label="Вентиляція" unit={`${cur}/гол.`}>{ni(f('vent', '1200'), sf('vent'), isReadOnly)}</FormRow>
        <FormRow label="Прибирання гною" unit={`${cur}/гол.`}>{ni(f('manMech', '1800'), sf('manMech'), isReadOnly)}</FormRow>
        <FormRow label="Ветеринарія" unit={`${cur}/гол.`}>{ni(f('vet', '3500'), sf('vet'), isReadOnly)}</FormRow>
        <FormRow label="Енергія, вода" unit={`${cur}/гол.`}>{ni(f('energy', '2600'), sf('energy'), isReadOnly)}</FormRow>
        <FormRow label="Запліднення" unit={`${cur}/гол.`}>{ni(f('insem', '1400'), sf('insem'), isReadOnly)}</FormRow>
        <FormRow label="Страхування" unit={`${cur}/гол.`}>{ni(f('insureC', '900'), sf('insureC'), isReadOnly)}</FormRow>
        <FormRow label="Інші прямі" unit={`${cur}/гол.`}>{ni(f('otherC', '600'), sf('otherC'), isReadOnly)}</FormRow>
        <CalcRow label="Змінні витрати, всього (авто)" value={varCosts > 0 ? fmt(varCosts / rate, 0) : '—'} unit={cur} highlight />
        <CalcRow label="МД практичний (авто)" value={fmt(md / rate, 0)} unit={cur} />
        <CalcRow label="МД на 1 корову (авто)" value={heads > 0 ? fmt(mdHead / rate, 0) : '—'} unit={`${cur}/гол.`} />
      </FormSection>

    </div>
  )
}
