import { useState, useEffect, useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useFarmYearStore, useCurrency, useExchangeRate } from '../store'
import { farmYearsApi, type YearCompareModule } from '../api'
import { calcAssetTotals, type AssetRow } from '@/forms/components/AssetsTable'

// ─── helpers ────────────────────────────────────────────────────────────────

function fnum(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0
  const n = parseFloat(String(v))
  return isNaN(n) ? 0 : n
}

function fmt(v: number, dec = 0) {
  return v.toLocaleString('uk-UA', { minimumFractionDigits: dec, maximumFractionDigits: dec })
}

// ─── types ───────────────────────────────────────────────────────────────────

interface CascParams {
  capOwnPct: string     // % власного капіталу
  capHirePct: string    // % залученого капіталу
  capShare: string      // частка власного 0–1
  labor_own_ovr: string  // override год власної (пусто = зі «Загальної»)
  labor_hire_ovr: string // override год найманої (пусто = зі «Загальної»)
  wage_own_ovr: string  // override ставки (пусто = зі «Загальної»)
  wage_hire_ovr: string
  gen_labor_h: string   // год загального персоналу
  fixed_spec: string    // інші фіксовані спеціальні витрати
  overhead: string      // накладні витрати
}

const DEFAULT_PARAMS: CascParams = {
  capOwnPct: '15', capHirePct: '17', capShare: '0.5',
  labor_own_ovr: '', labor_hire_ovr: '',
  wage_own_ovr: '', wage_hire_ovr: '',
  gen_labor_h: '600',
  fixed_spec: '25000', overhead: '48000',
}

const MODULE_LABELS: Record<string, string> = {
  crop: 'Рослинництво', dairy: 'Молочна ВРХ', bulls: 'Бички',
  swine: 'Свині', poultry: 'Птахівництво', bees: 'Бджільництво',
}

// ─── auto-computed helpers ────────────────────────────────────────────────────

type AnyRecord = Record<string, unknown>

function getExtra(savedData: AnyRecord | null | undefined, module: string): AnyRecord {
  const mod = savedData?.[module]
  if (!mod || typeof mod !== 'object') return {}
  const ex = (mod as AnyRecord).extra_data
  return (ex && typeof ex === 'object') ? (ex as AnyRecord) : {}
}

function getRows(extra: AnyRecord, key: string): AnyRecord[] {
  const v = extra[key]
  return Array.isArray(v) ? v as AnyRecord[] : []
}

// ─── sub-components ───────────────────────────────────────────────────────────

const cls = 'w-full border border-neutral-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400'
const clsCalc = 'w-full border border-green-300 rounded px-2 py-1.5 text-sm bg-green-50 text-green-800 font-medium'
const clsInhBase = 'w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400'
const clsInh = clsInhBase + ' bg-blue-50 text-blue-700 border-blue-200'
const clsInhOvr = clsInhBase + ' bg-white text-neutral-800 border-neutral-300'

function PRow({ label, unit, note, children }: { label: React.ReactNode; unit?: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 py-1 border-b border-neutral-100 last:border-0">
      <div className="flex-1 text-sm text-neutral-700">
        {label}
        {note && <div className="text-xs text-neutral-400">{note}</div>}
      </div>
      <div className="w-36 shrink-0">{children}</div>
      {unit && <div className="w-14 text-xs text-neutral-400 shrink-0">{unit}</div>}
    </div>
  )
}

function SubHead({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs font-bold text-neutral-500 uppercase tracking-wide mt-3 mb-1 pt-2 border-t border-neutral-100 first:mt-0 first:border-0">
      {children}
    </div>
  )
}

function CascRow({ sign, label, note, value, mode, cur }: {
  sign?: string; label: string; note?: string; value: number; mode?: 'result' | 'deduct' | 'profit' | 'loss'; cur: string
}) {
  const bg = mode === 'result' ? 'bg-blue-50 font-bold text-blue-800'
    : mode === 'profit' ? 'bg-green-50 font-extrabold text-green-800'
    : mode === 'loss' ? 'bg-red-50 font-extrabold text-red-700'
    : ''
  return (
    <tr className={`border-b border-neutral-100 ${bg}`}>
      <td className="py-1.5 px-2 text-neutral-400 font-bold w-6 text-center text-sm">{sign ?? ''}</td>
      <td className="py-1.5 px-2 text-sm">
        {label}
        {note && <div className="text-xs text-neutral-400">{note}</div>}
      </td>
      <td className="py-1.5 px-3 text-right text-sm font-mono tabular-nums w-36">
        {fmt(value)} {cur}
      </td>
    </tr>
  )
}

function AutoBadge() {
  return (
    <span className="ml-1 text-xs font-bold bg-green-100 text-green-700 px-1.5 py-0.5 rounded">авто</span>
  )
}
function InhBadge() {
  return (
    <span className="ml-1 text-xs font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">зі «Загальної»</span>
  )
}

// ─── year-compare helpers ─────────────────────────────────────────────────────

function fmtN(val: string | null | undefined, dec = 2): string {
  if (val == null) return '—'
  const n = parseFloat(String(val))
  if (isNaN(n)) return '—'
  return n.toLocaleString('uk-UA', { minimumFractionDigits: dec, maximumFractionDigits: dec })
}

function Delta({ val }: { val: string | null }) {
  if (val == null) return <span className="text-neutral-400">—</span>
  const n = parseFloat(val)
  if (isNaN(n)) return <span className="text-neutral-400">—</span>
  const color = n > 0 ? 'text-green-600' : n < 0 ? 'text-red-600' : 'text-neutral-500'
  return (
    <span className={`font-mono text-sm ${color}`}>
      {n > 0 ? '+' : ''}{n.toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
    </span>
  )
}

function CompareRow({ row }: { row: YearCompareModule }) {
  return (
    <tr className="border-b border-neutral-100 hover:bg-neutral-50">
      <td className="py-2 px-3 text-sm font-medium">{MODULE_LABELS[row.module] ?? row.module}</td>
      <td className="py-2 px-3 text-sm text-right font-mono">{fmtN(row.year_a?.gm)}</td>
      <td className="py-2 px-3 text-sm text-right font-mono">{fmtN(row.year_b?.gm)}</td>
      <td className="py-2 px-3 text-right"><Delta val={row.delta_gm} /></td>
      <td className="py-2 px-3 text-sm text-right font-mono">{fmtN(row.year_a?.profit)}</td>
      <td className="py-2 px-3 text-sm text-right font-mono">{fmtN(row.year_b?.profit)}</td>
      <td className="py-2 px-3 text-right"><Delta val={row.delta_profit} /></td>
    </tr>
  )
}

// ─── main component ───────────────────────────────────────────────────────────

export function AnalysisTab() {
  const farmYear = useFarmYearStore((s) => s.farmYear)
  const cur = useCurrency()
  const rate = useExchangeRate()
  const currentYear = farmYear?.year ?? new Date().getFullYear()
  const [compareYear, setCompareYear] = useState(currentYear - 1)

  const storageKey = farmYear ? `casc_params_${farmYear.id}` : null

  const [params, setParams] = useState<CascParams>(() => {
    if (!storageKey) return { ...DEFAULT_PARAMS }
    try {
      const stored = localStorage.getItem(storageKey)
      return stored ? { ...DEFAULT_PARAMS, ...JSON.parse(stored) } : { ...DEFAULT_PARAMS }
    } catch {
      return { ...DEFAULT_PARAMS }
    }
  })

  useEffect(() => {
    if (!storageKey) return
    try { localStorage.setItem(storageKey, JSON.stringify(params)) } catch {}
  }, [params, storageKey])

  const sp = useCallback((key: keyof CascParams) => (v: string) =>
    setParams(p => ({ ...p, [key]: v })), [])

  // ── queries ──────────────────────────────────────────────────────────────────

  const { data: savedData } = useQuery({
    queryKey: ['farm-year-data', farmYear?.id],
    queryFn: () => farmYearsApi.data(farmYear!.id),
    enabled: !!farmYear,
  })

  const { data: marginData } = useQuery({
    queryKey: ['margin-summary', farmYear?.id],
    queryFn: () => farmYearsApi.marginSummary(farmYear!.id),
    enabled: !!farmYear,
  })

  const { data: compareData, isLoading: compareLoading, isError: compareError } = useQuery({
    queryKey: ['year-compare', farmYear?.farm_id, compareYear, currentYear],
    queryFn: () => farmYearsApi.compareYears(farmYear!.farm_id, compareYear, currentYear),
    enabled: !!farmYear && compareYear !== currentYear,
  })

  const availableYears = Array.from({ length: 10 }, (_, i) => currentYear - 1 - i)

  // ── auto-compute from General tab ─────────────────────────────────────────

  const generalExtra = useMemo(() => getExtra(savedData as AnyRecord, 'general'), [savedData])

  const landSummary = useMemo(() => {
    const rows = getRows(generalExtra, 'land_fund')
    const sum = (fn: (r: AnyRecord) => number) => rows.reduce((s, r) => s + fn(r), 0)
    const rSum = (r: AnyRecord) => fnum(r.own as string) + fnum(r.rent as string)
    const isArable = (r: AnyRecord) => ((r.type as string) ?? '').toLowerCase().includes('рілл')
    return {
      rent: sum(r => fnum(r.rent as string)),
      own:  sum(r => fnum(r.own as string)),
      rentArable: rows.filter(isArable).reduce((s, r) => s + fnum(r.rent as string), 0),
      ownArable:  rows.filter(isArable).reduce((s, r) => s + fnum(r.own as string), 0),
      total: sum(rSum),
    }
  }, [generalExtra])

  const autoWageOwn   = fnum(generalExtra.wage_own as string)
  const autoWageHire  = fnum(generalExtra.wage_hire as string)
  const autoRentPrice = fnum(generalExtra.rent_price as string)
  const autoLandValue = fnum(generalExtra.land_value as string)

  // auto labor hours from General tab
  const autoLaborOwn  = fnum(generalExtra.labor_family as string)
  const autoLaborHire = fnum(savedData?.general?.employees_full_time as string)
                          * (fnum(generalExtra.hPerm as string) || 1800)
                      + fnum(savedData?.general?.employees_seasonal as string)
                          * (fnum(generalExtra.hSeas as string) || 800)

  // effective values (override if user typed something)
  const wageOwn   = fnum(params.wage_own_ovr)   || autoWageOwn
  const wageHire  = fnum(params.wage_hire_ovr)  || autoWageHire
  const laborOwn  = fnum(params.labor_own_ovr)  || autoLaborOwn
  const laborHire = fnum(params.labor_hire_ovr) || autoLaborHire

  // ── auto assets from GeneralInfoTab ──────────────────────────────────────
  const machRows  = getRows(generalExtra, 'assets_machines')  as AssetRow[]
  const buildRows = getRows(generalExtra, 'assets_buildings') as AssetRow[]
  const hasMach   = machRows.length  > 0
  const hasBuild  = buildRows.length > 0

  const machTotals  = calcAssetTotals(machRows)
  const buildTotals = calcAssetTotals(buildRows)

  const machTotalA  = machRows.reduce( (s, r) => s + fnum(r.cost_a) * (fnum(r.count) || 1), 0)
  const buildTotalA = buildRows.reduce((s, r) => s + fnum(r.cost_a) * (fnum(r.count) || 1), 0)

  // ── cascade computation ───────────────────────────────────────────────────

  const totalMD = marginData
    ? marginData.by_module.reduce((acc, m) => acc + fnum(m.gm), 0) : 0
  const totalVarCosts = marginData
    ? marginData.by_module.reduce((acc, m) => acc + fnum(m.variable_costs), 0) : 0

  const op  = fnum(params.capOwnPct)  / 100
  const hp  = fnum(params.capHirePct) / 100
  const sh  = fnum(params.capShare)
  const avg = op * sh + hp * (1 - sh)

  const cap = totalVarCosts * 0.6 * avg
  const m1  = totalMD - cap

  const lab = laborOwn  * wageOwn
            + laborHire * wageHire
  const m2  = m1 - lab

  const rentHa = landSummary.rent
  const ownHa  = landSummary.own
  const land   = rentHa * autoRentPrice + ownHa * autoLandValue / 100
  const m3     = m2 - land

  const mf = hasMach  ? (machTotals.depr  + machTotals.maint)  : 0
  const bf = hasBuild ? (buildTotals.depr + buildTotals.maint) : 0
  const mc = (machTotalA + buildTotalA) / 2 * avg
  const gl = fnum(params.gen_labor_h) * (wageOwn + wageHire) / 2
  const profit = m3 - mf - bf - mc - gl - fnum(params.fixed_spec) - fnum(params.overhead)

  // ── input helpers ─────────────────────────────────────────────────────────

  const noNeg = (e: React.KeyboardEvent) => { if (e.key === '-') e.preventDefault() }
  const stripNeg = (v: string) => v.startsWith('-') ? v.slice(1) : v

  const ni = (key: keyof CascParams) => (
    <input type="number" step="any" min="0" value={params[key]}
      onKeyDown={noNeg}
      onChange={e => sp(key)(stripNeg(e.target.value))}
      className={cls} />
  )

  const niOvr = (key: keyof CascParams, autoVal: number) => (
    <input type="number" step="any" min="0" value={params[key]}
      onKeyDown={noNeg}
      onChange={e => sp(key)(stripNeg(e.target.value))}
      placeholder={autoVal > 0 ? fmt(autoVal) : '—'}
      className={params[key] ? clsInhOvr : clsInh} />
  )

  return (
    <div className="space-y-8 max-w-5xl p-4">

      {/* ── Каскадний аналіз ── */}
      <div>
        <h3 className="text-base font-semibold text-neutral-800 mb-1">
          📊 Аналіз · каскад МД → МД I → МД II → МД III → Прибуток
        </h3>
        <div className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded px-3 py-2 mb-4">
          🔗 Підтягнуто: <b>МД {fmt(totalMD / rate)} {cur} зі «МД»</b> · <b>ставки/земля зі «Загальної»</b> · решта параметрів вводиться вручну нижче
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* ── Ліва колонка: параметри ── */}
          <div>
            <SubHead>💰 Капітал оборотних активів</SubHead>
            <PRow label="% власного" unit="%">{ni('capOwnPct')}</PRow>
            <PRow label="% залученого" unit="%">{ni('capHirePct')}</PRow>
            <PRow label="Частка власного" unit="0–1">{ni('capShare')}</PRow>

            <SubHead>🚜 Техніка <InhBadge /></SubHead>
            {hasMach ? (
              <>
                <PRow label={<>Балансова вартість <AutoBadge /></>} unit={cur}>
                  <input readOnly value={fmt(machTotalA / rate)} className={clsCalc} />
                </PRow>
                <PRow label={<>Аморт.+ремонт/рік <AutoBadge /></>} unit={cur}>
                  <input readOnly value={fmt((machTotals.depr + machTotals.maint) / rate)} className={clsCalc} />
                </PRow>
              </>
            ) : (
              <div className="text-xs text-neutral-400 py-2">
                Заповніть «Основні засоби → Машини та обладнання» у вкладці «Загальна» — дані підтягнуться автоматично.
              </div>
            )}

            <SubHead>🏗️ Будівлі <InhBadge /></SubHead>
            {hasBuild ? (
              <>
                <PRow label={<>Балансова вартість <AutoBadge /></>} unit={cur}>
                  <input readOnly value={fmt(buildTotalA / rate)} className={clsCalc} />
                </PRow>
                <PRow label={<>Аморт.+обслуговування/рік <AutoBadge /></>} unit={cur}>
                  <input readOnly value={fmt((buildTotals.depr + buildTotals.maint) / rate)} className={clsCalc} />
                </PRow>
              </>
            ) : (
              <div className="text-xs text-neutral-400 py-2">
                Заповніть «Основні засоби → Будівлі та споруди» у вкладці «Загальна» — дані підтягнуться автоматично.
              </div>
            )}

            <SubHead>👷 Праця виробнича <InhBadge /></SubHead>
            <PRow label={<>Власна праця <InhBadge /></>} unit="год"
              note={params.labor_own_ovr ? undefined : autoLaborOwn > 0 ? `авто: ${fmt(autoLaborOwn, 0)} год (сім. праця)` : 'заповніть «Сімейна праця» у «Загальній»'}>
              {niOvr('labor_own_ovr', autoLaborOwn)}
            </PRow>
            <PRow label={<>ЗП власна <InhBadge /></>} unit={`${cur}/год`}
              note={params.wage_own_ovr ? undefined : autoWageOwn > 0 ? `авто: ${fmt(autoWageOwn)} ${cur}/год` : 'заповніть у «Загальній»'}>
              {niOvr('wage_own_ovr', autoWageOwn)}
            </PRow>
            <PRow label={<>Наймана праця <InhBadge /></>} unit="год"
              note={params.labor_hire_ovr ? undefined : autoLaborHire > 0 ? `авто: ${fmt(autoLaborHire, 0)} год (постійні+сезонні)` : 'заповніть кількість працівників у «Загальній»'}>
              {niOvr('labor_hire_ovr', autoLaborHire)}
            </PRow>
            <PRow label={<>ЗП наймана <InhBadge /></>} unit={`${cur}/год`}
              note={params.wage_hire_ovr ? undefined : autoWageHire > 0 ? `авто: ${fmt(autoWageHire)} ${cur}/год` : 'заповніть у «Загальній»'}>
              {niOvr('wage_hire_ovr', autoWageHire)}
            </PRow>

            <SubHead>🌿 Земля <InhBadge /></SubHead>
            <PRow label={<>Оренда (рілля×ставку) <AutoBadge /></>} unit={cur}
              note={`${fmt(rentHa)} га × ${fmt(autoRentPrice / rate)} ${cur}/га`}>
              <input readOnly value={fmt(rentHa * autoRentPrice / rate)} className={clsCalc} />
            </PRow>
            <PRow label={<>Альтерн. власної (1%) <AutoBadge /></>} unit={cur}
              note={`${fmt(ownHa)} га × ${fmt(autoLandValue / rate)} × 1%`}>
              <input readOnly value={fmt(ownHa * autoLandValue / 100 / rate)} className={clsCalc} />
            </PRow>

            <SubHead>📦 Постійні витрати</SubHead>
            <PRow label="Загальна праця" unit="год">{ni('gen_labor_h')}</PRow>
            <PRow label="Фіксовані спец." unit={cur}>{ni('fixed_spec')}</PRow>
            <PRow label="Накладні" unit={cur}>{ni('overhead')}</PRow>
          </div>

          {/* ── Права колонка: каскадна таблиця ── */}
          <div>
            {totalMD === 0 ? (
              <div className="py-12 text-center text-neutral-400 text-sm">
                Введіть дані по модулях, щоб побачити каскад
              </div>
            ) : (
              <table className="w-full border-collapse text-sm">
                <tbody>
                  <CascRow label={`МД господарства`}
                    note={marginData?.by_module.filter(m => fnum(m.gm) !== 0).map(m => MODULE_LABELS[m.module]).join(', ')}
                    value={totalMD / rate} cur={cur} />
                  <CascRow sign="−" label="Відсотки на оборотний капітал"
                    note={`ЗВ×0.6×avg% (${fmt(op*sh*100+hp*(1-sh)*100,1)}%)`}
                    value={cap / rate} cur={cur} />
                  <CascRow label="МД I" value={m1 / rate} mode="result" cur={cur} />
                  <CascRow sign="−" label="Виробнича праця"
                    note={`${fmt(laborOwn, 0)} год × ${fmt(wageOwn / rate)} + ${fmt(laborHire, 0)} год × ${fmt(wageHire / rate)}`}
                    value={lab / rate} cur={cur} />
                  <CascRow label="МД II" value={m2 / rate} mode="result" cur={cur} />
                  <CascRow sign="−" label="Земля"
                    note="оренда + альтернативна власної"
                    value={land / rate} cur={cur} />
                  <CascRow label="МД III" value={m3 / rate} mode="result" cur={cur} />
                  <CascRow sign="−" label="Техніка: аморт.+ремонт"
                    value={mf / rate} cur={cur} />
                  <CascRow sign="−" label="Будівлі: аморт.+утримання"
                    value={bf / rate} cur={cur} />
                  <CascRow sign="−" label="Відсотки на основний капітал"
                    value={mc / rate} cur={cur} />
                  <CascRow sign="−" label="Загальна праця"
                    value={gl / rate} cur={cur} />
                  <CascRow sign="−" label="Інші постійні спеціальні"
                    value={fnum(params.fixed_spec) / rate} cur={cur} />
                  <CascRow sign="−" label="Накладні витрати"
                    value={fnum(params.overhead) / rate} cur={cur} />
                  <CascRow sign="=" label="Підприємницький дохід / Прибуток"
                    value={profit / rate} mode={profit >= 0 ? 'profit' : 'loss'} cur={cur} />
                </tbody>
              </table>
            )}

            {/* Підсумкові показники */}
            {totalMD !== 0 && (
              <div className="mt-4 border border-blue-200 rounded-lg bg-blue-50 p-3 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-600">МД господарства</span>
                  <span className="font-mono font-semibold">{fmt(totalMD / rate)} {cur}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Прибуток</span>
                  <span className={`font-mono font-semibold ${profit >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                    {fmt(profit / rate)} {cur}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Рентаб. за МД</span>
                  <span className="font-mono font-semibold">
                    {(totalVarCosts + totalMD) > 0 ? fmt(totalMD / (totalVarCosts + totalMD) * 100, 1) + ' %' : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Потреба в оборотному капіталі</span>
                  <span className="font-mono font-semibold">{fmt(totalVarCosts * 0.6 / rate)} {cur}</span>
                </div>
              </div>
            )}
            <p className="text-xs text-neutral-400 mt-2">
              Параметри зберігаються автоматично в браузері для цього господарського року.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-neutral-200 pt-6" />

      {/* ── Порівняння років ── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-neutral-800">Порівняння років</h3>
          <div className="flex items-center gap-3">
            <span className="text-sm text-neutral-600">Порівняти з роком:</span>
            <select value={compareYear} onChange={e => setCompareYear(Number(e.target.value))}
              className="border border-neutral-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary">
              {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <span className="text-sm text-neutral-400">→ {currentYear}</span>
          </div>
        </div>

        {compareLoading && <div className="py-12 text-center text-neutral-400">Завантаження...</div>}
        {compareError && <div className="py-8 text-center text-neutral-500">Немає даних за {compareYear} рік.</div>}

        {compareData && (
          <div className="overflow-x-auto rounded-lg border border-neutral-200">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200">
                  <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Галузь</th>
                  <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">МД {compareData.year_a}</th>
                  <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">МД {compareData.year_b}</th>
                  <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">Δ МД</th>
                  <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">Прибуток {compareData.year_a}</th>
                  <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">Прибуток {compareData.year_b}</th>
                  <th className="py-2 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide text-right">Δ Прибуток</th>
                </tr>
              </thead>
              <tbody>
                {compareData.by_module.map(row => <CompareRow key={row.module} row={row} />)}
              </tbody>
              <tfoot>
                <tr className="bg-neutral-100 border-t-2 border-neutral-300">
                  <td className="py-2 px-3 text-sm font-bold">Разом</td>
                  <td colSpan={2} />
                  <td className="py-2 px-3 text-right"><Delta val={compareData.delta_total_gm} /></td>
                  <td colSpan={2} />
                  <td className="py-2 px-3 text-right"><Delta val={compareData.delta_total_profit} /></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
