import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useFarmYearStore, useValidationIssuesForTab, useCurrency, useExchangeRate } from '../store'
import { farmYearsApi } from '../api'
import { useAutosave } from '../useAutosave'
import { useCropMemory } from '../useCropMemory'
import { FormSection } from '@/forms/components/FormSection'
import { FormRow, CalcRow } from '@/forms/components/FormRow'
import { DynamicTable } from '@/forms/components/DynamicTable'
import { useExtraData, fnum, fmt } from '@/forms/components/useExtraData'
import type { ColDef } from '@/forms/components/DynamicTable'
import { NumericInput } from '@/forms/components/NumericInput'

const CROP_SUGGESTIONS = [
  'Пшениця озима', 'Пшениця яра', 'Ячмінь ярий', 'Ячмінь озимий',
  'Кукурудза на зерно', 'Кукурудза на силос', 'Соняшник', 'Соя',
  'Ріпак озимий', 'Ріпак ярий', 'Цукровий буряк', 'Картопля',
  'Горох', 'Тритикале озиме', 'Жито озиме', 'Овес', 'Гречка',
  'Просо', 'Сорго', 'Льон олійний', 'Льон-довгунець', 'Люцерна',
  'Конюшина', 'Тимофіївка', 'Вика', 'Суданська трава',
  'Томати', 'Огірки', 'Капуста', 'Морква', 'Цибуля',
]

const DEFAULT_CROP_PLAN_ROWS = [{ crop: '', area: '' }]

function FODDER_COLS(cur: string): ColDef[] {
  return [
    { key: 'name',  label: 'Кормова культура',     type: 'text' },
    { key: 'area',  label: 'Площа, га',            type: 'number', width: '80px' },
    { key: 'yield', label: 'Урожай, т/га',         type: 'number', width: '90px' },
    { key: 'mj',    label: 'МДж/кг',              type: 'number', width: '70px' },
    { key: 'cost',  label: `Собів., ${cur}/т`,     type: 'number', width: '100px' },
    { key: 'prod',  label: 'Вироблено, т (авто)', type: 'text',   width: '110px',
      compute: (r) => { const t = fnum(r.area) * fnum(r.yield); return t > 0 ? t.toFixed(1) : '' } },
  ]
}
const DEFAULT_FODDER = [
  { name: 'Силос кукурудзяний', area: '', yield: '35', mj: '2.6', cost: '' },
  { name: 'Сінаж люцерни',      area: '', yield: '18', mj: '3.8', cost: '' },
  { name: 'Фуражне зерно',      area: '', yield: '',   mj: '11.5',cost: '' },
]

function toQhaMultiplier(unit: string): number {
  if (unit === 'т') return 10
  if (unit === 'кг') return 0.01
  return 1 // ц
}

const UNIT_OPTIONS = ['ц', 'т', 'кг']

function makeMainProdCols(suggestions: string[]): ColDef[] {
  return [
    { key: 'name',       label: 'Вид продукції',   type: 'text', suggestions },
    { key: 'unit',       label: 'Од.',             type: 'select', width: '55px', options: UNIT_OPTIONS },
    { key: 'gross_ha',   label: 'Вал.врожай/га',  type: 'number', width: '100px' },
    { key: 'qty_ha',     label: 'Товарна/га',      type: 'number', width: '90px' },
    { key: 'price',      label: 'Ціна, грн/од.',   type: 'number', width: '90px' },
    { key: 'revenue_ha', label: 'Сума/га (авто)',  type: 'text',   width: '100px',
      compute: (r) => { const v = fnum(r.qty_ha) * fnum(r.price); return v > 0 ? fmt(v, 0) : '' } },
  ]
}
const DEFAULT_MAIN_PRODUCTS = [
  { name: '', unit: 'ц', gross_ha: '', qty_ha: '', price: '' },
]

function makeSideProdCols(suggestions: string[]): ColDef[] {
  return [
    { key: 'name',       label: 'Вид продукції',  type: 'text', suggestions },
    { key: 'unit',       label: 'Од.',            type: 'select', width: '55px', options: UNIT_OPTIONS },
    { key: 'qty_ha',     label: 'К-сть/га',       type: 'number', width: '90px' },
    { key: 'price',      label: 'Ціна, грн/од.',  type: 'number', width: '90px' },
    { key: 'revenue_ha', label: 'Сума/га (авто)', type: 'text',   width: '100px',
      compute: (r) => { const v = fnum(r.qty_ha) * fnum(r.price); return v > 0 ? fmt(v, 0) : '' } },
  ]
}
const DEFAULT_SIDE_PRODUCTS = [
  { name: '', unit: 'ц', qty_ha: '', price: '' },
]

const CROP_ROTATION_COLS: ColDef[] = [
  { key: 'crop',     label: 'Культура',            type: 'text' },
  { key: 'prev',     label: 'Попередник',           type: 'text', width: '130px' },
  { key: 'rotation', label: 'Позиція в сівозміні', type: 'text', width: '140px' },
  { key: 'notes',    label: 'Примітки',             type: 'text' },
]

const clsC = 'w-full bg-green-50 text-green-800 font-semibold italic border border-green-200 rounded px-2 py-1 text-xs text-right'

function ni(v: string, fn: (s: string) => void, dis: boolean) {
  return <NumericInput value={v} onChange={fn} disabled={dis} />
}

export function CropTab() {
  const farmYear   = useFarmYearStore((s) => s.farmYear)
  const issues     = useValidationIssuesForTab('crop')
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
    savedData?.crop?.extra_data as Record<string, unknown> | null | undefined,
  )

  const { suggestions: cropSuggestions, remember: rememberCrops } = useCropMemory(CROP_SUGGESTIONS)

  useEffect(() => {
    if (savedData === undefined || initialized) return
    const ed = savedData?.crop?.extra_data as Record<string, unknown> | null
    if (ed) setExtra(ed)
    setInitialized(true)
  }, [savedData, initialized, setExtra])

  useEffect(() => {
    const names = [
      ...getRows('crop_plan', []).map(r => r.crop),
      ...getRows('main_products', []).map(r => r.name),
      ...getRows('side_products', []).map(r => r.name),
      ...getRows('fodder', []).map(r => r.name),
    ].filter(Boolean)
    rememberCrops(names)
  }, [extra]) // eslint-disable-line react-hooks/exhaustive-deps

  const f  = (key: string, def = '') => get(key, def)
  const sf = (key: string) => (v: string) => setField(key, v)

  const arableHa = parseFloat(savedData?.general?.arable_land_ha ?? '0') || 0
  const fodderRows = getRows('fodder', DEFAULT_FODDER)
  const planSumForFodder = getRows('crop_plan', DEFAULT_CROP_PLAN_ROWS).reduce((s, r) => s + fnum(r.area), 0)
  const availableForFodder = arableHa > 0 ? Math.max(0, arableHa - planSumForFodder) : 0

  function handleFodderChange(newRows: Record<string, string>[]) {
    let changedIdx = -1
    for (let i = 0; i < newRows.length; i++) {
      if (newRows[i].area !== (fodderRows[i]?.area ?? '')) { changedIdx = i; break }
    }
    if (changedIdx === -1) { setRows('fodder', newRows); return }
    const rawStr = newRows[changedIdx].area
    const raw = fnum(rawStr)
    const isNegStr = rawStr.startsWith('-')
    const otherSum = newRows.reduce((s, r, i) => i === changedIdx ? s : s + fnum(r.area), 0)
    const maxForRow = arableHa > 0 ? Math.max(0, availableForFodder - otherSum) : raw
    const clamped = Math.min(Math.max(0, raw), maxForRow)
    if (isNegStr || clamped !== raw) {
      setRows('fodder', newRows.map((r, i) =>
        i === changedIdx ? { ...r, area: String(parseFloat(clamped.toFixed(4))) } : r
      ))
    } else {
      setRows('fodder', newRows)
    }
  }

  const cropPlanCols = useMemo<ColDef[]>(() => [
    { key: 'crop', label: 'Культура',        type: 'text', suggestions: cropSuggestions },
    { key: 'area', label: 'Площа, га',       type: 'number', width: '110px' },
    { key: 'pct',  label: '% ріллі (авто)',  type: 'text', width: '110px',
      compute: (r) => arableHa > 0 && r.area ? ((fnum(r.area) / arableHa) * 100).toFixed(1) : '' },
    { key: 'prev', label: 'Попередник',      type: 'text', width: '130px' },
  ], [arableHa, cropSuggestions])

  const mainProdCols = useMemo(() => makeMainProdCols(cropSuggestions), [cropSuggestions])
  const sideProdCols = useMemo(() => makeSideProdCols(cropSuggestions), [cropSuggestions])

  // Revenue: main products — ensure unit field for rows saved before unit selector was added
  const mainProds = getRows('main_products', DEFAULT_MAIN_PRODUCTS).map(r => ({ unit: 'ц', ...r }))
  const mainRevHa = mainProds.reduce((s, r) => s + fnum(r.qty_ha) * fnum(r.price), 0)
  // Always in ц/га (for fertilizer calc and backend)
  const mainQtyHa = mainProds.reduce((s, r) => s + fnum(r.qty_ha) * toQhaMultiplier(r.unit), 0)

  // Revenue: side products
  const sideProds = getRows('side_products', DEFAULT_SIDE_PRODUCTS).map(r => ({ unit: 'ц', ...r }))
  const sideRevHa = sideProds.reduce((s, r) => s + fnum(r.qty_ha) * fnum(r.price), 0)
  // Always in ц/га (for fertilizer calc and backend)
  const sideQtyHa = sideProds.reduce((s, r) => s + fnum(r.qty_ha) * toQhaMultiplier(r.unit), 0)

  const areaHa    = fnum(f('area_ha'))
  const subsidyHa = fnum(f('subsidy_ha'))
  const revTotalHa = mainRevHa + sideRevHa + subsidyHa
  const revTotal   = revTotalHa * areaHa

  // Fertilizer N/P/K
  const nQtyHa = fnum(f('fert_n_main')) * mainQtyHa + fnum(f('fert_n_side')) * sideQtyHa
  const pQtyHa = fnum(f('fert_p_main')) * mainQtyHa + fnum(f('fert_p_side')) * sideQtyHa
  const kQtyHa = fnum(f('fert_k_main')) * mainQtyHa + fnum(f('fert_k_side')) * sideQtyHa
  const nCostHa = nQtyHa * fnum(f('fert_n_price'))
  const pCostHa = pQtyHa * fnum(f('fert_p_price'))
  const kCostHa = kQtyHa * fnum(f('fert_k_price'))
  const fertTotalHa = nCostHa + pCostHa + kCostHa

  // Other variable costs
  const seedCostHa    = fnum(f('seed_cost_ha'))
  const zzrHa         = fnum(f('zzr_ha'))
  const mechContractHa = fnum(f('mech_contract_ha'))
  const mechOwnHa     = fnum(f('mech_own_ha'))
  const dryHa         = fnum(f('dry_ha'))
  const insureHa      = fnum(f('insure_ha'))
  const otherHa       = fnum(f('other_ha'))
  const varCostsHa    = seedCostHa + fertTotalHa + zzrHa + mechContractHa + mechOwnHa + dryHa + insureHa + otherHa

  // MD
  const mdHa = revTotalHa - varCostsHa

  const { status, lastSavedAt } = useAutosave({
    data: extra,
    enabled: !!farmYear && !isReadOnly && initialized,
    saveFn: async () => {
      const cropName    = mainProds[0]?.name || ''
      const priceMain   = mainQtyHa > 0 ? mainRevHa / mainQtyHa : 0
      const priceSide   = sideQtyHa > 0 ? sideRevHa / sideQtyHa : 0
      return farmYearsApi.save(farmYear!.id, {
        crop: {
          crop_name:              cropName,
          area_ha:                areaHa,
          yield_main_qha:         mainQtyHa,
          price_main:             priceMain,
          yield_by_product:       sideQtyHa,
          price_by_product:       priceSide,
          subsidy_ha:             subsidyHa,
          seed_cost_ha:           seedCostHa,
          fertilizer_n_cost_ha:   nCostHa,
          fertilizer_p_cost_ha:   pCostHa,
          fertilizer_k_cost_ha:   kCostHa,
          pesticide_cost_ha:      zzrHa,
          machinery_cost_ha:      mechContractHa + mechOwnHa,
          drying_cost_ha:         dryHa,
          other_variable_cost_ha: insureHa + otherHa,
          extra_data:             extra,
        } as Record<string, unknown>,
      })
    },
  })

  const fertRow = (label: string, kMain: string, kSide: string, kPrice: string, qty: number, cost: number) => (
    <tr className="hover:bg-neutral-50">
      <td className="px-2 py-1 border border-neutral-200 text-xs font-semibold text-neutral-700">{label}</td>
      <td className="border border-neutral-200 p-0">
        <input type="number" step="any" min="0" value={f(kMain)}
          onChange={e => setField(kMain, e.target.value)} disabled={isReadOnly}
          className="w-full px-2 py-1 text-xs border-none focus:outline-none focus:ring-1 focus:ring-blue-400 bg-transparent" />
      </td>
      <td className="border border-neutral-200 p-0">
        <input type="number" step="any" min="0" value={f(kSide)}
          onChange={e => setField(kSide, e.target.value)} disabled={isReadOnly}
          className="w-full px-2 py-1 text-xs border-none focus:outline-none focus:ring-1 focus:ring-blue-400 bg-transparent" />
      </td>
      <td className="border border-neutral-200 p-0">
        <input type="text" readOnly value={qty > 0 ? qty.toFixed(1) : ''}
          className="w-full px-2 py-1 text-xs border-none bg-neutral-50 text-neutral-600 italic" />
      </td>
      <td className="border border-neutral-200 p-0">
        <input type="number" step="any" min="0" value={f(kPrice)}
          onChange={e => setField(kPrice, e.target.value)} disabled={isReadOnly}
          className="w-full px-2 py-1 text-xs border-none focus:outline-none focus:ring-1 focus:ring-blue-400 bg-transparent" />
      </td>
      <td className="border border-neutral-200 p-0">
        <input type="text" readOnly value={cost > 0 ? fmt(cost, 0) : ''}
          className="w-full px-2 py-1 text-xs border-none bg-green-50 text-green-800 font-semibold italic" />
      </td>
    </tr>
  )

  return (
    <div className="max-w-3xl space-y-6 p-4">
      {/* Save status */}
      <div className="flex items-center gap-2 text-xs text-neutral-400">
        {!initialized && <span>Завантаження...</span>}
        {initialized && status === 'saving' && <span>Збереження...</span>}
        {initialized && status === 'saved' && lastSavedAt && (
          <span>Збережено о {lastSavedAt.toLocaleTimeString('uk')}</span>
        )}
        {initialized && status === 'error' && <span className="text-red-500">Помилка збереження</span>}
      </div>

      {/* Validation issues */}
      {issues.map((issue) => (
        <div key={issue.rule_id} className={`px-3 py-2 rounded text-sm ${
          issue.severity === 'error' ? 'bg-red-50 text-red-700 border border-red-200'
            : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
          {issue.message_uk}
        </div>
      ))}

      {/* Автозв'язки */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2.5 text-xs text-blue-700 flex gap-2">
        <span className="shrink-0">🔗</span>
        <div>
          Рілля зі «Загальної»: <b>{arableHa > 0 ? arableHa.toFixed(2) + ' га' : '—'}</b> ·
          % від ріллі рахується наживо · гній від тваринництва зменшує добрива (у вкладці «Аналіз»)
        </div>
      </div>

      {/* Зведені результати */}
      {areaHa > 0 && (
        <FormSection title="Зведені результати" color="green">
          <div className="space-y-1">
            <CalcRow label="МД/га" value={fmt(mdHa / rate)} unit={`${cur}/га`} highlight />
            <CalcRow label="МД загальний" value={fmt(mdHa * areaHa / rate)} unit={cur} highlight />
          </div>
        </FormSection>
      )}

      {/* Структура посівних площ */}
      <FormSection title="Структура посівних площ" color="blue">
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <p className="text-xs text-neutral-500">
            Рілля <b>{arableHa > 0 ? arableHa.toFixed(2) + ' га' : '—'}</b> зі «Загальної» · % від ріллі — авто.
          </p>
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <span>Вегетаційний період:</span>
            <input
              type="number" step="1" min="7" max="365"
              value={get('veg_days')}
              onChange={e => setField('veg_days', e.target.value)}
              disabled={isReadOnly}
              placeholder="180"
              className="w-20 border border-neutral-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-agro-primary disabled:bg-neutral-50"
            />
            <span>днів</span>
          </div>
        </div>
        <DynamicTable
          columns={cropPlanCols}
          rows={getRows('crop_plan', DEFAULT_CROP_PLAN_ROWS)}
          onChange={(rows) => setRows('crop_plan', rows)}
          addLabel="+ Культура"
          defaultRow={{ crop: '', area: '', prev: '' }}
          readOnly={isReadOnly}
        />
        {arableHa > 0 && (() => {
          const planSum = getRows('crop_plan', DEFAULT_CROP_PLAN_ROWS).reduce((s, r) => s + fnum(r.area), 0)
          const fodderSum = getRows('fodder', DEFAULT_FODDER).reduce((s, r) => s + fnum(r.area), 0)
          const total = planSum + fodderSum
          const fallow = Math.max(0, arableHa - total)
          return (
            <div className="mt-2 grid grid-cols-3 gap-4 text-xs text-neutral-600">
              <div className="flex justify-between"><span>Під культурами+кормами:</span><b>{fmt(total, 1)} га</b></div>
              <div className="flex justify-between"><span>Пар (авто):</span><b>{fallow > 0 ? fmt(fallow, 1) + ' га' : '—'}</b></div>
              <div className={`flex justify-between ${total > arableHa ? 'text-red-600 font-semibold' : ''}`}>
                <span>{total > arableHa ? '⚠ Перевищення ріллі' : 'К-сть культур:'}</span>
                <b>{total > arableHa ? fmt(total - arableHa, 1) + ' га' : getRows('crop_plan', DEFAULT_CROP_PLAN_ROWS).length + ' шт.'}</b>
              </div>
            </div>
          )
        })()}
      </FormSection>

      {/* Сівозміна */}
      <FormSection title="Сівозміна (необов'язково)">
        <DynamicTable
          columns={CROP_ROTATION_COLS}
          rows={getRows('crop_rotation', [])}
          onChange={(rows) => setRows('crop_rotation', rows)}
          addLabel="+ Позиція сівозміни"
          defaultRow={{ crop: '', prev: '', rotation: '', notes: '' }}
          readOnly={isReadOnly}
        />
      </FormSection>

      {/* Кормовиробництво */}
      <FormSection title="Кормовиробництво → тваринництво" color="blue">
        <p className="text-xs text-neutral-500 mb-2">
          Кормові культури вирощуються в межах ріллі. Площа враховується у плані посівів.
          «Власні» корми споживаються тваринницькими галузями за собівартістю.
        </p>
        {arableHa > 0 && (
          <p className="text-xs text-blue-600 mb-2">
            Доступно для кормів: <b>{fmt(availableForFodder, 1)} га</b>
            {' '}(рілля {fmt(arableHa, 1)} − культури {fmt(planSumForFodder, 1)} га)
          </p>
        )}
        <DynamicTable
          columns={FODDER_COLS(cur)}
          rows={fodderRows}
          onChange={handleFodderChange}
          addLabel="+ Кормова культура"
          defaultRow={{ name: '', area: '', yield: '', mj: '', cost: '' }}
          readOnly={isReadOnly}
        />
        {(() => {
          const totalProd = fodderRows.reduce((s, r) => s + fnum(r.area) * fnum(r.yield), 0)
          const totalArea = fodderRows.reduce((s, r) => s + fnum(r.area), 0)
          if (totalArea <= 0) return null
          return (
            <div className="mt-2 space-y-1">
              <CalcRow label="Площа під кормами (авто)" value={fmt(totalArea, 1)} unit="га" />
              <CalcRow label="Вироблено кормів (авто)" value={totalProd > 0 ? fmt(totalProd, 1) : '—'} unit="т" highlight />
            </div>
          )
        })()}
      </FormSection>

      {/* Площа для розрахунку МД */}
      <FormSection title="Площа та валова виручка" color="green">
        <FormRow label="Площа для розрахунку МД" unit="га"
          tip="Площа культур, для якої рахується МД на га. Зазвичай = рілля або сума з плану посівів.">
          {ni(f('area_ha'), sf('area_ha'), isReadOnly)}
        </FormRow>
        {planSumForFodder > 0 && (
          <p className="text-xs text-neutral-400 -mt-1 mb-2">
            Сума з плану посівів:{' '}
            <b className="text-neutral-600">{fmt(planSumForFodder, 1)} га</b>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => sf('area_ha')(String(planSumForFodder))}
                className="ml-2 text-blue-500 hover:text-blue-700 underline"
              >
                підставити
              </button>
            )}
          </p>
        )}

        <p className="text-xs font-semibold text-neutral-600 mt-4 mb-2">Основна продукція</p>
        <DynamicTable
          columns={mainProdCols}
          rows={mainProds}
          onChange={(rows) => setRows('main_products', rows)}
          addLabel="+ Основна продукція"
          defaultRow={{ name: '', unit: 'ц', gross_ha: '', qty_ha: '', price: '' }}
          readOnly={isReadOnly}
        />
        <div className="mt-1">
          <CalcRow label="Основна продукція, всього (авто)" value={mainRevHa > 0 ? fmt(mainRevHa / rate, 0) : '—'} unit={`${cur}/га`} />
        </div>

        <p className="text-xs font-semibold text-neutral-600 mt-4 mb-2">Побічна продукція (солома, жмих тощо)</p>
        <DynamicTable
          columns={sideProdCols}
          rows={sideProds}
          onChange={(rows) => setRows('side_products', rows)}
          addLabel="+ Побічна продукція"
          defaultRow={{ name: '', unit: 'ц', qty_ha: '', price: '' }}
          readOnly={isReadOnly}
        />
        <div className="mt-1">
          <CalcRow label="Побічна продукція, всього (авто)" value={sideRevHa > 0 ? fmt(sideRevHa / rate, 0) : '—'} unit={`${cur}/га`} />
        </div>

        <div className="mt-3 pt-2 border-t border-neutral-200 space-y-1">
          <FormRow label="Субсидії / дотації" unit={`${cur}/га`} tip="Прямі виплати держави на гектар посіву">
            {ni(f('subsidy_ha'), sf('subsidy_ha'), isReadOnly)}
          </FormRow>
          <CalcRow label="Валова виручка, всього (авто)" value={revTotalHa > 0 ? fmt(revTotalHa / rate, 0) : '—'} unit={`${cur}/га`} highlight />
          {areaHa > 0 && (
            <CalcRow label={`Виручка загальна (× ${fmt(areaHa, 1)} га) (авто)`} value={fmt(revTotal / rate, 0)} unit={cur} />
          )}
        </div>
      </FormSection>

      {/* Змінні витрати */}
      <FormSection title="Пропорційно-змінні витрати" color="red">
        <FormRow label="Насіння та садивний матеріал" unit={`${cur}/га`}>
          {ni(f('seed_cost_ha'), sf('seed_cost_ha'), isReadOnly)}
        </FormRow>

        {/* N/P/K fertilizer table */}
        <p className="text-xs font-semibold text-neutral-600 mt-3 mb-1">Добрива N/P/K</p>
        <p className="text-xs text-neutral-500 mb-2">
          Норма кг/ц × сума товарної продукції = потреба кг/га × ціна = витрати {cur}/га.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-neutral-50">
                <th className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200 w-16">Добриво</th>
                <th className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200 w-24">кг/ц осн.</th>
                <th className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200 w-24">кг/ц поб.</th>
                <th className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200 w-28">Потреба кг/га<br/><span className="font-normal opacity-60">авто</span></th>
                <th className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200 w-24">Ціна, {cur}/кг</th>
                <th className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200 w-28">Сума {cur}/га<br/><span className="font-normal opacity-60">авто</span></th>
              </tr>
            </thead>
            <tbody>
              {fertRow('N',     'fert_n_main', 'fert_n_side', 'fert_n_price', nQtyHa, nCostHa)}
              {fertRow('P₂O₅', 'fert_p_main', 'fert_p_side', 'fert_p_price', pQtyHa, pCostHa)}
              {fertRow('K₂O',  'fert_k_main', 'fert_k_side', 'fert_k_price', kQtyHa, kCostHa)}
            </tbody>
          </table>
        </div>
        <div className="mt-1">
          <CalcRow label="Добрива, всього (авто)" value={fertTotalHa > 0 ? fmt(fertTotalHa / rate, 0) : '—'} unit={`${cur}/га`} highlight />
        </div>

        <div className="mt-3 space-y-2">
          <FormRow label="Засоби захисту рослин (ЗЗР)" unit={`${cur}/га`}>
            {ni(f('zzr_ha'), sf('zzr_ha'), isReadOnly)}
          </FormRow>
          <FormRow label="Послуги підрядників (механізація)" unit={`${cur}/га`}>
            {ni(f('mech_contract_ha'), sf('mech_contract_ha'), isReadOnly)}
          </FormRow>
          <FormRow label="Власна техніка" unit={`${cur}/га`}>
            {ni(f('mech_own_ha'), sf('mech_own_ha'), isReadOnly)}
          </FormRow>
          <FormRow label="Сушіння / зберігання зерна" unit={`${cur}/га`}>
            {ni(f('dry_ha'), sf('dry_ha'), isReadOnly)}
          </FormRow>
          <FormRow label="Страхування посіву" unit={`${cur}/га`}>
            {ni(f('insure_ha'), sf('insure_ha'), isReadOnly)}
          </FormRow>
          <FormRow label="Інші прямі витрати" unit={`${cur}/га`}>
            {ni(f('other_ha'), sf('other_ha'), isReadOnly)}
          </FormRow>
          <div className="pt-1 border-t border-neutral-200">
            <CalcRow label="Пропорційно-змінні, всього (авто)" value={varCostsHa > 0 ? fmt(varCostsHa / rate, 0) : '—'} unit={`${cur}/га`} highlight />
          </div>
        </div>
      </FormSection>

      {/* МД практичний */}
      <FormSection title="Маржинальний дохід" color="blue">
        <div className="space-y-2">
          <CalcRow label="Виручка" value={revTotalHa > 0 ? fmt(revTotalHa / rate) : '—'} unit={`${cur}/га`} />
          <CalcRow label="Змінні витрати" value={varCostsHa > 0 ? fmt(varCostsHa / rate) : '—'} unit={`${cur}/га`} />
          <div className="border-t border-blue-300 pt-2 space-y-1">
            <CalcRow label="МД практичний" value={fmt(mdHa / rate)} unit={`${cur}/га`} highlight />
            {areaHa > 0 && (
              <CalcRow label={`МД практичний загальний (× ${fmt(areaHa, 1)} га)`} value={fmt(mdHa * areaHa / rate)} unit={cur} highlight />
            )}
          </div>
        </div>
        <p className="text-xs text-neutral-400 mt-3">
          Постійні витрати (праця, амортизація, оренда, податки) та каскад МД I–III — у вкладці «Аналіз».
        </p>
      </FormSection>

    </div>
  )
}
