import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query'
import { useFarmYearStore, useIsReadonly, useCurrency, useExchangeRate } from '../store'
import { farmYearsApi, type SpecializationUpdate } from '../api'
import { useAutosave } from '../useAutosave'
import { FormSection } from '@/forms/components/FormSection'
import { FormRow, CalcRow } from '@/forms/components/FormRow'
import { DynamicTable } from '@/forms/components/DynamicTable'
import { AssetsTable, calcAssetTotals } from '@/forms/components/AssetsTable'
import type { AssetRow } from '@/forms/components/AssetsTable'
import { RegionCombobox } from '@/forms/components/RegionCombobox'
import { useExtraData, fnum, fmt } from '@/forms/components/useExtraData'
import type { ColDef } from '@/forms/components/DynamicTable'

const MODULES: { key: SpecializationUpdate['module']; label: string; desc: string }[] = [
  { key: 'crop',    label: 'Рослинництво',  desc: 'Польові культури, сівозміна' },
  { key: 'dairy',   label: 'Молочна ВРХ',   desc: 'Молоко, телята, вибракування' },
  { key: 'bulls',   label: 'Бички',          desc: 'Відгодівля бичків на м\'ясо' },
  { key: 'swine',   label: 'Свині',          desc: 'Відгодівля свиней' },
  { key: 'poultry', label: 'Птахівництво',   desc: 'Бройлери, м\'ясна птиця' },
  { key: 'bees',    label: 'Бджільництво',   desc: 'Мед, продукти бджільництва' },
]

interface GeneralForm {
  hromada: string
  employees_full_time: string
  employees_seasonal: string
  notes: string
}

function toField(v: string | null | undefined): string {
  if (v == null || v === '0' || v === '0.00') return ''
  const n = parseFloat(v)
  return isNaN(n) ? String(v) : String(n)
}

const cls = 'w-full border border-neutral-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary disabled:bg-neutral-50'

function fmtHa(v: number): string {
  return v > 0 ? String(+v.toFixed(4)) + ' га' : '—'
}

const LAND_COLS: ColDef[] = [
  { key: 'type',  label: 'Вид угідь',        type: 'text' },
  { key: 'own',   label: 'Власна, га',        type: 'number', width: '110px' },
  { key: 'rent',  label: 'Орендована, га',    type: 'number', width: '110px' },
  { key: 'total', label: 'Разом, га (авто)',  type: 'text',   width: '110px',
    compute: (r) => { const t = fnum(r.own) + fnum(r.rent); return t > 0 ? String(+t.toFixed(4)) : '' } },
]
const DEFAULT_LAND_ROWS = [
  { type: 'Рілля',                     own: '', rent: '' },
  { type: 'Луки та природні пасовища', own: '', rent: '' },
  { type: 'Культурні пасовища',         own: '', rent: '' },
  { type: 'Сінокоси',                  own: '', rent: '' },
  { type: 'Багаторічні насадження',    own: '', rent: '' },
  { type: 'Ліс та лісосмуги',          own: '', rent: '' },
]

const LU_COEF: Record<string, number> = {
  'корова': 1.0, 'дій': 1.0, 'нетель': 0.8,
  'бич': 0.6, 'теля': 0.3,
  'свиноматка': 0.5, 'свин': 0.3, 'порося': 0.05,
  'вівц': 0.1, 'коз': 0.1, 'кінь': 1.2,
  'бройлер': 0.014, 'курк': 0.014, 'качк': 0.02, 'гус': 0.04,
}
function calcLURow(species: string, heads: string): string {
  const h = parseFloat(heads) || 0
  if (h <= 0) return ''
  const sp = species.toLowerCase()
  let coef = 0
  for (const [key, val] of Object.entries(LU_COEF)) {
    if (sp.includes(key)) { coef = val; break }
  }
  return coef > 0 ? (h * coef).toFixed(2) : ''
}

const LIVESTOCK_COLS: ColDef[] = [
  { key: 'species', label: 'Вид тварин',         type: 'text' },
  { key: 'type',    label: 'Статево-вікова гр.', type: 'text',   width: '130px' },
  { key: 'heads',   label: 'Поголів\'я, гол.',   type: 'number', width: '100px' },
  { key: 'lu',      label: 'УГ (авто)',           type: 'text',   width: '80px',
    compute: (r) => calcLURow(r.species ?? '', r.heads ?? '') },
  { key: 'notes',   label: 'Примітки',            type: 'text' },
]

const LIVESTOCK_MODULES = ['dairy', 'bulls', 'swine', 'poultry']

const ORG_FORMS = ['ФГ (фермерське господарство)', 'ТОВ', 'ПП', 'СТОВ', 'ФОП', 'Інше']
const CURRENCIES = ['грн', '€', '$', 'PLN']

export function GeneralInfoTab() {
  const farmYear        = useFarmYearStore((s) => s.farmYear)
  const specializations = useFarmYearStore((s) => s.specializations)
  const setSpecializations = useFarmYearStore((s) => s.setSpecializations)
  const isViewerReadonly = useIsReadonly()
  const setCurrency = useFarmYearStore((s) => s.setCurrency)
  const setExchangeRate = useFarmYearStore((s) => s.setExchangeRate)
  const cur = useCurrency()
  const rate = useExchangeRate()
  const qc = useQueryClient()
  const [initialized, setInitialized] = useState(false)
  const [nbuLoading, setNbuLoading] = useState(false)

  const NBU_CODE: Record<string, string> = { '€': 'EUR', '$': 'USD', 'PLN': 'PLN' }
  const RATE_KEY: Record<string, string> = { '€': 'rates_eur', '$': 'rates_usd', 'PLN': 'rates_pln' }

  const fetchNbuRate = async (currency: string) => {
    const code = NBU_CODE[currency]
    const key = RATE_KEY[currency]
    if (!code || !key) return
    setNbuLoading(true)
    try {
      const token = localStorage.getItem('access_token')
      const res = await fetch(`/api/v1/exchange-rate/${code}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      const data = await res.json() as { rate: number }
      if (data.rate) setField(key, String(data.rate))
    } catch {
      // silently ignore — user can enter manually
    } finally {
      setNbuLoading(false)
    }
  }

  const { register, watch, reset, setValue } = useForm<GeneralForm>({
    defaultValues: { hromada: '', employees_full_time: '', employees_seasonal: '', notes: '' },
  })
  const formData = watch()

  const { data: savedData, isFetched } = useQuery({
    queryKey: ['farm-year-data', farmYear?.id],
    queryFn:  () => farmYearsApi.data(farmYear!.id),
    enabled:  !!farmYear?.id,
  })

  const { extra, setExtra, setRows, getRows, setField, get } = useExtraData(
    savedData?.general?.extra_data as Record<string, unknown> | null | undefined,
  )

  useEffect(() => {
    const saved = extra?.currency as string | undefined
    if (saved && saved !== cur) setCurrency(saved)
  }, [extra?.currency, setCurrency]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sync exchange rate to global store so all tabs can divide CalcRow values
  useEffect(() => {
    const currency = extra?.currency as string | undefined
    if (!currency || currency === 'грн') { setExchangeRate(1); return }
    const key = RATE_KEY[currency]
    if (!key) return
    const rate = parseFloat((extra?.[key] as string | undefined) ?? '0')
    setExchangeRate(rate > 0 ? rate : 1)
  }, [extra?.currency, extra?.rates_eur, extra?.rates_usd, extra?.rates_pln]) // eslint-disable-line react-hooks/exhaustive-deps

  const extraCurrency = extra?.currency as string | undefined
  useEffect(() => {
    if (!extraCurrency || extraCurrency === 'грн' || isReadOnly) return
    const key = RATE_KEY[extraCurrency]
    if (key && !extra?.[key]) fetchNbuRate(extraCurrency)
  }, [extraCurrency]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (initialized || !isFetched) return
    const d = savedData?.general
    if (d) {
      reset({
        hromada:             d.hromada ?? '',
        employees_full_time: toField(d.employees_full_time),
        employees_seasonal:  toField(d.employees_seasonal),
        notes:               d.notes ?? '',
      })
      if (d.extra_data && typeof d.extra_data === 'object') {
        setExtra(d.extra_data as Record<string, unknown>)
      }
    }
    setInitialized(true)
  }, [savedData, isFetched, initialized, reset, setExtra])

  const specsMutation = useMutation({
    mutationFn: (specs: SpecializationUpdate[]) =>
      farmYearsApi.updateSpecializations(farmYear!.id, specs),
    onSuccess: (updated) => {
      setSpecializations(updated)
      qc.invalidateQueries({ queryKey: ['farm-year-specs', farmYear!.id] })
    },
  })

  const { status, lastSavedAt } = useAutosave({
    data: { ...formData, _extra: extra },
    enabled: !!farmYear && farmYear.status === 'draft' && initialized && !isViewerReadonly,
    saveFn: async (data) => {
      const extraData = (data as Record<string, unknown>)._extra as Record<string, unknown> | undefined
      const landRows = (extraData?.land_fund as Array<Record<string, string>> | undefined) ?? []
      function rowSum(r: Record<string, string>) { return fnum(r.own) + fnum(r.rent) }
      const total_land_ha  = landRows.reduce((s, r) => s + rowSum(r), 0)
      const arable_land_ha = landRows.filter(r => r.type?.toLowerCase().includes('рілл')).reduce((s, r) => s + rowSum(r), 0)
      const pasture_ha     = landRows.filter(r => { const t = r.type?.toLowerCase() ?? ''; return t.includes('пасовищ') || t.includes('луки') || t.includes('луг') || t.includes('сінокос') }).reduce((s, r) => s + rowSum(r), 0)
      const perennial_ha   = landRows.filter(r => r.type?.toLowerCase().includes('багаторічн')).reduce((s, r) => s + rowSum(r), 0)

      const general: Record<string, unknown> = {
        total_land_ha:   total_land_ha   || null,
        arable_land_ha:  arable_land_ha  || null,
        pasture_ha:      pasture_ha      || null,
        perennial_ha:    perennial_ha    || null,
        extra_data:      extra,
      }
      if (data.hromada)             general.hromada             = data.hromada
      if (data.employees_full_time) general.employees_full_time = Number(data.employees_full_time)
      if (data.employees_seasonal)  general.employees_seasonal  = Number(data.employees_seasonal)
      if (data.notes)               general.notes               = data.notes
      return farmYearsApi.save(farmYear!.id, { general })
    },
  })

  const handleToggleModule = (module: SpecializationUpdate['module'], active: boolean) => {
    if (!farmYear || farmYear.status === 'final') return
    const existing = specializations.map((s) => ({
      module: s.module as SpecializationUpdate['module'],
      is_active: s.module === module ? active : s.is_active,
      sort_order: s.sort_order,
    }))
    const hasModule = specializations.some((s) => s.module === module)
    const specs: SpecializationUpdate[] = hasModule
      ? existing
      : [...existing, { module, is_active: active, sort_order: specializations.length }]
    specsMutation.mutate(specs)
  }

  const isReadOnly   = farmYear?.status === 'final' || isViewerReadonly
  const hasLivestock = specializations.some(
    (s) => LIVESTOCK_MODULES.includes(s.module) && s.is_active,
  )

  const landSummary = useMemo(() => {
    const rows = getRows('land_fund', DEFAULT_LAND_ROWS)
    function rowSum(r: Record<string, string>) { return fnum(r.own) + fnum(r.rent) }
    const arable   = rows.filter(r => r.type?.toLowerCase().includes('рілл')).reduce((s, r) => s + rowSum(r), 0)
    const pasture  = rows.filter(r => { const t = r.type?.toLowerCase() ?? ''; return t.includes('пасовищ') || t.includes('луки') || t.includes('луг') || t.includes('сінокос') }).reduce((s, r) => s + rowSum(r), 0)
    return {
      total:        rows.reduce((s, r) => s + rowSum(r), 0),
      own:          rows.reduce((s, r) => s + fnum(r.own), 0),
      rent:         rows.reduce((s, r) => s + fnum(r.rent), 0),
      arable,
      pasture,
      perennial:    rows.filter(r => r.type?.toLowerCase().includes('багаторічн')).reduce((s, r) => s + rowSum(r), 0),
      agricultural: arable + pasture,
    }
  }, [getRows])

  const assetTotals = useMemo(() => {
    const m = calcAssetTotals(getRows('assets_machines',  []) as AssetRow[])
    const b = calcAssetTotals(getRows('assets_buildings', []) as AssetRow[])
    return { depr: m.depr + b.depr, maint: m.maint + b.maint }
  }, [getRows])

  const hPerm       = fnum(get('hPerm'))       || 1800
  const hSeas       = fnum(get('hSeas'))        || 800
  const laborFamily = fnum(get('labor_family'))
  const laborFund   = fnum(formData.employees_full_time) * hPerm
    + fnum(formData.employees_seasonal) * hSeas
    + laborFamily

  const ni = (key: string, step = 'any') => (
    <input type="number" step={step} min="0" value={get(key)}
      onKeyDown={(e) => { if (e.key === '-') e.preventDefault() }}
      onChange={e => { const v = e.target.value; setField(key, v.startsWith('-') ? v.slice(1) : v) }}
      disabled={isReadOnly} className={cls} />
  )
  const ti = (key: string, placeholder = '') => (
    <input type="text" value={get(key)}
      onChange={e => setField(key, e.target.value)}
      disabled={isReadOnly} placeholder={placeholder} className={cls} />
  )
  const sel = (key: string, options: string[]) => {
    const stored = get(key)
    const isCustom = stored === '__custom__' || (!!stored && !options.includes(stored))
    if (isCustom) {
      const displayVal = stored === '__custom__' ? '' : stored
      return (
        <div className="flex gap-1">
          <input
            type="text"
            value={displayVal}
            placeholder="Введіть назву..."
            onChange={e => setField(key, e.target.value !== '' ? e.target.value : '__custom__')}
            disabled={isReadOnly}
            className={`${cls} flex-1`}
          />
          {!isReadOnly && (
            <button type="button" onClick={() => setField(key, options[0])}
              title="Повернутись до списку"
              className="shrink-0 text-xs text-neutral-400 hover:text-red-500 border border-neutral-300 rounded px-2">
              ✕
            </button>
          )}
        </div>
      )
    }
    return (
      <select
        value={stored || options[0]}
        onChange={e => setField(key, e.target.value === '__custom__' ? '__custom__' : e.target.value)}
        disabled={isReadOnly}
        className={cls}
      >
        {options.map(o => <option key={o} value={o}>{o}</option>)}
        {!isReadOnly && <option value="__custom__">— Ввести своє...</option>}
      </select>
    )
  }

  return (
    <div className="max-w-4xl space-y-6 p-4">
      {/* Save status */}
      <div className="flex items-center gap-2 text-xs text-neutral-400">
        {!initialized && <span>Завантаження...</span>}
        {initialized && status === 'saving' && <span>Збереження...</span>}
        {initialized && status === 'saved' && lastSavedAt && (
          <span>Збережено о {lastSavedAt.toLocaleTimeString('uk')}</span>
        )}
        {initialized && status === 'error' && <span className="text-red-500">Помилка збереження</span>}
      </div>

      {/* Галузі виробництва */}
      <FormSection title="Галузі виробництва">
        <p className="text-xs text-neutral-500 mb-3">
          Позначте активні галузі — кожна відкриває відповідну вкладку для введення даних.
        </p>
        <div className="grid grid-cols-2 gap-3">
          {MODULES.map(({ key, label, desc }) => {
            const spec = specializations.find((s) => s.module === key)
            const isActive = spec?.is_active ?? false
            return (
              <label
                key={key}
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  isActive ? 'border-agro-primary bg-agro-primary/5' : 'border-neutral-200 bg-white hover:border-agro-primary/50'
                } ${isReadOnly ? 'cursor-default' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={isActive}
                  disabled={isReadOnly || specsMutation.isPending}
                  onChange={(e) => handleToggleModule(key, e.target.checked)}
                  className="w-4 h-4 accent-agro-primary"
                />
                <div>
                  <div className="text-sm font-medium">{label}</div>
                  <div className="text-xs text-neutral-400">{desc}</div>
                </div>
              </label>
            )
          })}
        </div>
      </FormSection>

      {/* Паспорт підприємства */}
      <FormSection title="Паспорт підприємства">
        <FormRow label="ПІБ викладача / відповідального" tip="Викладач відповідає за збір та перевірку даних">
          {ti('teacher', 'Іваненко Іван Іванович')}
        </FormRow>
        <FormRow label="ПІБ студента" tip="Студент збирає дані по господарству">
          {ti('student', 'Петренко Петро Петрович')}
        </FormRow>
        <FormRow label="Навчальний заклад / організація">
          {sel('school', [
            'НУБіП України',
            'ВСП «Рівненський фаховий коледж НУБіП України»',
            'ВСП «Ніжинський фаховий коледж НУБіП України»',
            'ВСП «Бережанський фаховий коледж НУБіП України»',
            'ВСП «Боярський фаховий коледж НУБіП України»',
            'ВСП «Немішаївський фаховий коледж НУБіП України»',
            'ВСП «Мукачівський фаховий коледж НУБіП України»',
            'ВСП «Ірпінський фаховий коледж НУБіП України»',
            'ВСП «Бобровицький фаховий коледж ім. О.Майнової НУБіП України»',
            'ВСП «Заліщицький фаховий коледж ім. Є. Храпливого НУБіП України»',
            'ВП НУБіП України «Ніжинський агротехнічний інститут»',
            'ВП НУБіП України «Бережанський агротехнічний інститут»',
            'Інше',
          ])}
        </FormRow>
        <FormRow label="Рік звіту">
          {ni('year', '1')}
        </FormRow>
        <FormRow label="Район, область" tip="Де розташоване господарство">
          <RegionCombobox
            value={formData.hromada}
            onChange={v => setValue('hromada', v, { shouldDirty: true })}
            disabled={isReadOnly}
            className={cls}
          />
        </FormRow>
        <FormRow label="Організаційно-правова форма">
          {sel('org_form', ORG_FORMS)}
        </FormRow>
        <FormRow label="Грошова одиниця">
          {sel('currency', CURRENCIES)}
        </FormRow>
        {get('currency') && get('currency') !== 'грн' && (() => {
          const key = RATE_KEY[get('currency')]
          return key ? (
            <div className="mt-2">
              <FormRow label={`Курс ${get('currency')} → грн`}>
                <div className="flex gap-2 items-center">
                  {ni(key, '0.01')}
                  <button
                    type="button"
                    onClick={() => fetchNbuRate(get('currency'))}
                    disabled={nbuLoading || isReadOnly}
                    className="shrink-0 text-xs text-agro-primary hover:underline disabled:opacity-40 whitespace-nowrap"
                    title="Підтягнути офіційний курс НБУ"
                  >
                    {nbuLoading ? '…' : '↻ НБУ'}
                  </button>
                </div>
              </FormRow>
            </div>
          ) : null
        })()}
        <FormRow label="Спеціалізація господарства">
          <input type="text" value={get('specialization')}
            onChange={e => setField('specialization', e.target.value)}
            disabled={isReadOnly}
            placeholder="рослинництво, тваринництво, змішане…"
            className={cls} />
        </FormRow>
      </FormSection>

      {/* Агрокліматичні умови */}
      <FormSection title="Агрокліматичні умови">
        <FormRow label="Середня сума опадів" unit="мм">
          {ni('rain', '1')}
        </FormRow>
        <FormRow label="Зрошування">
          {sel('irrig', ['ні', 'так'])}
        </FormRow>
      </FormSection>

      {/* Земельний фонд */}
      <FormSection title="Земельний фонд господарства" color="blue">
        <p className="text-xs text-neutral-500 mb-2">
          Рілля → площа рослинництва. Підсумки та категорії розраховуються автоматично.
        </p>
        <DynamicTable
          columns={LAND_COLS}
          rows={getRows('land_fund', DEFAULT_LAND_ROWS)}
          onChange={(rows) => setRows('land_fund', rows)}
          addLabel="+ Вид угідь"
          readOnly={isReadOnly}
        />
        {/* Авто-підсумок по категоріях */}
        <div className="mt-3 bg-neutral-50 border border-neutral-200 rounded-lg p-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-500">Рілля</span>
            <span className="font-medium tabular-nums">{fmtHa(landSummary.arable)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Власна земля</span>
            <span className="font-medium tabular-nums">{fmtHa(landSummary.own)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Пасовища та сінокоси</span>
            <span className="font-medium tabular-nums">{fmtHa(landSummary.pasture)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Орендована земля</span>
            <span className="font-medium tabular-nums">{fmtHa(landSummary.rent)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Багаторічні насадження</span>
            <span className="font-medium tabular-nums">{fmtHa(landSummary.perennial)}</span>
          </div>
          <div className="flex justify-between border-t border-neutral-300 col-span-2 pt-1.5 mt-0.5">
            <span className="text-neutral-700 font-medium">Загальна площа с/г угідь (авто)</span>
            <span className="font-bold tabular-nums text-agro-primary">{fmtHa(landSummary.agricultural)}</span>
          </div>
          <div className="flex justify-between col-span-2 pt-0.5">
            <span className="text-neutral-700 font-medium">Загальна площа землі (авто)</span>
            <span className="font-bold tabular-nums text-agro-primary">{fmtHa(landSummary.total)}</span>
          </div>
        </div>
        {/* Орендна плата та вартість землі */}
        <div className="grid grid-cols-2 gap-4 mt-3">
          <FormRow label="Орендна плата" unit="грн/га/р" tip="Договірна орендна плата за 1 га ріллі на рік">
            {ni('rent_price', '1')}
          </FormRow>
          <FormRow label="Вартість власної землі" unit="грн/га" tip="Ринкова або нормативна оцінка 1 га власної землі (для розрахунку альтернативних витрат)">
            {ni('land_value', '1')}
          </FormRow>
        </div>
        {(fnum(get('rent_price')) > 0 || fnum(get('land_value')) > 0) && (
          <div className="mt-2 space-y-1">
            {fnum(get('rent_price')) > 0 && landSummary.rent > 0 && (
              <CalcRow
                label="Оренда, всього (авто)"
                value={fmt(landSummary.rent * fnum(get('rent_price')) / rate)}
                unit={`${cur}/рік`}
              />
            )}
            {fnum(get('land_value')) > 0 && landSummary.own > 0 && (
              <CalcRow
                label="Альтерн. вартість власної землі (1%) (авто)"
                value={fmt(landSummary.own * fnum(get('land_value')) * 0.01 / rate)}
                unit={`${cur}/рік`}
              />
            )}
          </div>
        )}
      </FormSection>

      {/* Основні засоби виробництва */}
      <FormSection title="Основні засоби виробництва" color="amber">
        <p className="text-xs text-neutral-500 mb-3">
          Вкажіть балансову вартість (A), залишкову (R), строк служби (N) та % ремонту.
          Амортизація = (A−R)/N × к-сть. Ремонт = A × % × к-сть. Розраховується автоматично.
        </p>
        <p className="text-xs font-semibold text-neutral-600 mb-1.5">Машини та обладнання</p>
        <AssetsTable
          rows={getRows('assets_machines', []) as AssetRow[]}
          onChange={(rows) => setRows('assets_machines', rows)}
          readOnly={isReadOnly}
        />
        <p className="text-xs font-semibold text-neutral-600 mt-4 mb-1.5">Будівлі та споруди</p>
        <AssetsTable
          rows={getRows('assets_buildings', []) as AssetRow[]}
          onChange={(rows) => setRows('assets_buildings', rows)}
          readOnly={isReadOnly}
        />
        {(assetTotals.depr + assetTotals.maint) > 0 && (
          <div className="mt-3 border-t border-amber-200 pt-3 space-y-1">
            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-1">Разом по господарству (авто)</p>
            <CalcRow label="Амортизація, всього"              value={fmt(assetTotals.depr  / rate, 0)} unit={`${cur}/рік`} />
            <CalcRow label="Ремонт та обслуговування, всього" value={fmt(assetTotals.maint / rate, 0)} unit={`${cur}/рік`} />
            <CalcRow label="Загальні витрати на ОЗ"           value={fmt((assetTotals.depr + assetTotals.maint) / rate, 0)} unit={`${cur}/рік`} />
          </div>
        )}
      </FormSection>

      {/* Структура поголів'я — тільки коли є активне тваринництво */}
      {hasLivestock && (
        <FormSection title="Структура поголів'я худоби" color="blue">
          <p className="text-xs text-neutral-500 mb-2">
            Вид тварин: «корова/дій» → ВРХ, «бич» → бички/бичок, «свиноматка» або «свин» → свині, «бройлер/курк» → птиця.
            УГ авто (корова=1.0, бичок=0.6, свиня=0.3, курка=0.014). Порядок слів у назві — довільний.
          </p>
          <DynamicTable
            columns={LIVESTOCK_COLS}
            rows={getRows('livestock_plan', [])}
            onChange={(rows) => setRows('livestock_plan', rows)}
            addLabel="+ Додати групу тварин"
            readOnly={isReadOnly}
          />
        </FormSection>
      )}

      {/* Трудові ресурси */}
      <FormSection title="Трудові ресурси та ставки" color="blue">
        <p className="text-xs text-neutral-500 mb-3">
          Ставки — джерело для каскаду аналізу. Трудовий баланс розраховується автоматично.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <FormRow label="Постійних працівників" unit="осіб">
            <input type="number" min="0" {...register('employees_full_time')} disabled={isReadOnly}
              onKeyDown={(e) => { if (e.key === '-') e.preventDefault() }}
              className={cls} />
          </FormRow>
          <FormRow label="Сезонних працівників" unit="осіб">
            <input type="number" min="0" {...register('employees_seasonal')} disabled={isReadOnly}
              onKeyDown={(e) => { if (e.key === '-') e.preventDefault() }}
              className={cls} />
          </FormRow>
          <FormRow label="Сімейна праця" unit="люд-год/р" tip="Кількість люд-годин праці членів сім'ї на рік">
            {ni('labor_family', '1')}
          </FormRow>
          <FormRow label="Год/рік на 1 постійного" unit="год/р" tip="Норма робочого часу постійного працівника (зазвичай 1800 год/р)">
            {ni('hPerm', '1')}
          </FormRow>
          <FormRow label="Год/сезон на 1 сезонного" unit="год/р" tip="Норма робочого часу сезонного працівника (зазвичай 800 год)">
            {ni('hSeas', '1')}
          </FormRow>
          <FormRow label="Ставка — власна праця" unit="грн/год" tip="Альтернативні витрати власної/сімейної праці (зазвичай 80–150 грн/год)">
            {ni('wage_own', '0.01')}
          </FormRow>
          <FormRow label="Ставка — наймана праця" unit="грн/год" tip="Фактична ставка оплати найманих працівників (без ПДФО)">
            {ni('wage_hire', '0.01')}
          </FormRow>
        </div>
        {/* Трудовий баланс */}
        <div className="mt-3 border-t border-neutral-200 pt-3 space-y-1">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-1">Трудовий баланс (авто)</p>
          <CalcRow
            label="Фонд робочого часу (авто)"
            value={laborFund > 0 ? fmt(laborFund, 0) : '—'}
            unit="люд-год"
          />
        </div>
        <div className="mt-3">
          <p className="text-xs text-neutral-500 mb-2">Список працівників (необов'язково):</p>
          <DynamicTable
            columns={[
              { key: 'name',     label: 'ПІБ',              type: 'text' },
              { key: 'role',     label: 'Посада',            type: 'text' },
              { key: 'phone',    label: 'Телефон',           type: 'text', width: '120px' },
              { key: 'pay_type', label: 'Тип оплати',        type: 'select', width: '140px',
                options: ['Місячний оклад', 'Годинна ставка', 'Обидва'] },
              { key: 'pay_rate', label: 'Ставка/Оклад, грн', type: 'number', width: '120px' },
            ]}
            rows={getRows('employees', [])}
            onChange={(rows) => setRows('employees', rows)}
            addLabel="+ Додати співробітника"
            defaultRow={{ name: '', role: '', phone: '', pay_type: 'Місячний оклад', pay_rate: '' }}
            readOnly={isReadOnly}
          />
        </div>
      </FormSection>

      {/* Примітки */}
      <FormSection title="Примітки">
        <textarea
          {...register('notes')}
          disabled={isReadOnly}
          rows={3}
          className="w-full border border-neutral-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary disabled:bg-neutral-50 resize-none"
          placeholder="Додаткова інформація про господарство..."
        />
      </FormSection>
    </div>
  )
}
