import { useEffect, lazy, Suspense, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { farmYearsApi } from '../api'
import { farmsApi } from '@/farms/api'
import { useFarmYearStore, useActiveModules, useIsReadonly, type ActiveTab } from '../store'
import { ValidationBanner } from '../components/ValidationBanner'
import { useAuth } from '@/auth/useAuth'
import { ShareModal } from '@/pages/ShareModal'

const GeneralInfoTab = lazy(() => import('../tabs/GeneralInfoTab').then((m) => ({ default: m.GeneralInfoTab })))
const MarginIncomeTab = lazy(() => import('../tabs/MarginIncomeTab').then((m) => ({ default: m.MarginIncomeTab })))
const CropTab = lazy(() => import('../tabs/CropTab').then((m) => ({ default: m.CropTab })))
const DairyTab = lazy(() => import('../tabs/DairyTab').then((m) => ({ default: m.DairyTab })))
const BullsTab = lazy(() => import('../tabs/BullsTab').then((m) => ({ default: m.BullsTab })))
const SwineTab = lazy(() => import('../tabs/SwineTab').then((m) => ({ default: m.SwineTab })))
const PoultryTab = lazy(() => import('../tabs/PoultryTab').then((m) => ({ default: m.PoultryTab })))
const BeesTab = lazy(() => import('../tabs/BeesTab').then((m) => ({ default: m.BeesTab })))
const AnalysisTab = lazy(() => import('../tabs/AnalysisTab').then((m) => ({ default: m.AnalysisTab })))

const TAB_LABELS: Record<string, string> = {
  general: 'Загальна',
  crop: 'Рослинництво',
  dairy: 'Молочна ВРХ',
  bulls: 'Бички',
  swine: 'Свині',
  poultry: 'Птахівництво',
  bees: 'Бджільництво',
  margin: 'МД',
  analysis: 'Аналіз',
}

function TabContent({ tab }: { tab: ActiveTab }) {
  return (
    <Suspense fallback={
      <div className="p-12 text-center text-neutral-400 text-sm">Завантаження...</div>
    }>
      {tab === 'general' && <GeneralInfoTab />}
      {tab === 'margin' && <MarginIncomeTab />}
      {tab === 'crop' && <CropTab />}
      {tab === 'dairy' && <DairyTab />}
      {tab === 'bulls' && <BullsTab />}
      {tab === 'swine' && <SwineTab />}
      {tab === 'poultry' && <PoultryTab />}
      {tab === 'bees' && <BeesTab />}
      {tab === 'analysis' && <AnalysisTab />}
    </Suspense>
  )
}

function SaveIndicator({ status }: { status: string }) {
  if (status === 'saving') return (
    <span className="text-xs flex items-center gap-1.5" style={{ color: 'var(--color-neutral-500)' }}>
      <span className="w-1.5 h-1.5 rounded-full animate-pulse inline-block" style={{ background: 'var(--color-accent-500)' }} />
      Зберігається...
    </span>
  )
  if (status === 'saved') return (
    <span className="text-xs flex items-center gap-1" style={{ color: 'var(--color-success-600)' }}>
      <span>✓</span> Збережено
    </span>
  )
  if (status === 'error') return (
    <span className="text-xs" style={{ color: 'var(--color-danger-500)' }}>⚠ Помилка збереження</span>
  )
  return null
}

async function downloadExport(farmYearId: string, format: 'pdf' | 'excel'): Promise<string | null> {
  const ext = format === 'pdf' ? 'pdf' : 'xlsx'
  const mime = format === 'pdf'
    ? 'application/pdf'
    : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  const token = localStorage.getItem('access_token')
  let res: Response
  try {
    res = await fetch(`/api/v1/farm-years/${farmYearId}/export/${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  } catch {
    return 'Мережева помилка'
  }
  if (!res.ok) {
    const detail = await res.json().then((d) => d?.detail).catch(() => null)
    return detail ?? `Помилка ${res.status}`
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(new Blob([blob], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = `agroforma_${farmYearId}.${ext}`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return null
}

function DeleteConfirmModal({ onConfirm, onCancel, isPending }: {
  onConfirm: () => void
  onCancel:  () => void
  isPending: boolean
}) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm">
        <div className="px-5 py-5">
          <h2 className="font-semibold text-neutral-900 mb-2">Видалити форму?</h2>
          <p className="text-sm text-neutral-500">
            Всі дані цієї форми буде видалено безповоротно. Цю дію не можна скасувати.
          </p>
        </div>
        <div className="px-5 pb-5 flex gap-2 justify-end">
          <button
            onClick={onCancel}
            disabled={isPending}
            className="px-4 py-2 text-sm text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 disabled:opacity-50"
          >
            Скасувати
          </button>
          <button
            onClick={onConfirm}
            disabled={isPending}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 font-medium"
          >
            {isPending ? 'Видалення…' : 'Так, видалити'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function WorkspacePage() {
  const { farmId, yearId, formId } = useParams<{ farmId?: string; yearId?: string; formId?: string }>()
  const resolvedYearId = formId ?? yearId
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user, logout } = useAuth()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [exportLoading, setExportLoading] = useState<'pdf' | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const activeTab = useFarmYearStore((s) => s.activeTab)
  const setActiveTab = useFarmYearStore((s) => s.setActiveTab)
  const setFarmYear = useFarmYearStore((s) => s.setFarmYear)
  const setSpecializations = useFarmYearStore((s) => s.setSpecializations)
  const setValidationIssues = useFarmYearStore((s) => s.setValidationIssues)
  const validationIssues = useFarmYearStore((s) => s.validationIssues)
  const saveStatus = useFarmYearStore((s) => s.saveStatus)
  const reset = useFarmYearStore((s) => s.reset)
  const activeModules = useActiveModules()
  const isReadonly = useIsReadonly()

  // Tabs mount once on first visit and stay mounted (hidden when inactive).
  // This prevents state loss and autosave race conditions on tab switch.
  const [mountedTabs, setMountedTabs] = useState<Set<ActiveTab>>(() => new Set([activeTab]))

  const { data: fy, isLoading } = useQuery({
    queryKey: ['farm-year', resolvedYearId],
    queryFn: () => farmYearsApi.get(resolvedYearId!),
    enabled: !!resolvedYearId,
  })

  const { data: specs } = useQuery({
    queryKey: ['farm-year-specs', resolvedYearId],
    queryFn: () => farmYearsApi.specializations(resolvedYearId!),
    enabled: !!resolvedYearId,
  })

  const { data: farm } = useQuery({
    queryKey: ['farm', farmId],
    queryFn: () => farmsApi.get(farmId!),
    enabled: !!farmId,
  })

  useEffect(() => {
    if (fy) setFarmYear(fy)
    return () => {
      reset()
      // Clear cached form data so the next visit always fetches fresh from server.
      // Without this, tabs re-initialize from stale cache and ignore new server data.
      qc.removeQueries({ queryKey: ['farm-year-data'] })
    }
  }, [fy, setFarmYear, reset, qc])

  useEffect(() => {
    if (specs) setSpecializations(specs)
  }, [specs, setSpecializations])

  useEffect(() => {
    setMountedTabs(prev => prev.has(activeTab) ? prev : new Set([...prev, activeTab]))
  }, [activeTab])

  const deleteMutation = useMutation({
    mutationFn: () => farmYearsApi.delete(resolvedYearId!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-forms'] })
      navigate('/dashboard')
    },
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-neutral-400 text-sm animate-pulse">Завантаження документа...</div>
      </div>
    )
  }

  if (!fy) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-neutral-500 text-sm">Рік не знайдено</div>
      </div>
    )
  }

  const allTabs: ActiveTab[] = ['general', ...activeModules as ActiveTab[], 'margin', 'analysis']
  const docTitle = farm ? `${farm.name} — ${fy.year}` : `${fy.year} рік`
  const initials = (user?.full_name || user?.email || '?')[0].toUpperCase()

  const handleExport = async (format: 'pdf') => {
    if (!resolvedYearId || exportLoading) return
    setExportLoading(format)
    setExportError(null)
    const err = await downloadExport(resolvedYearId, format)
    setExportLoading(null)
    if (err) setExportError(err)
  }

  // Mobile bottom nav: show 5 most-used tabs + dashboard link
  const BOTTOM_NAV_TABS: { id: ActiveTab; label: string; emoji: string }[] = [
    { id: 'general',  label: 'Загальне', emoji: '📋' },
    { id: 'crop',     label: 'Поля',     emoji: '🌾' },
    { id: 'dairy',    label: 'ВРХ',      emoji: '🐄' },
    { id: 'margin',   label: 'МД',       emoji: '📊' },
    { id: 'analysis', label: 'Аналіз',   emoji: '📈' },
  ]

  return (
    <div className="flex flex-col min-h-screen" style={{ background: 'var(--color-neutral-25)' }}>

      {/* Portrait overlay — visible only on narrow screens in portrait orientation */}
      <div className="landscape-overlay">
        <span className="landscape-overlay__icon">📱</span>
        <p className="landscape-overlay__title">Переверніть телефон</p>
        <p className="landscape-overlay__sub">Форма розрахована на горизонтальний режим.<br />Поверніть пристрій на 90°.</p>
      </div>

      {/* ── Header ── */}
      <header className="sticky top-0 z-40" style={{ background: '#fff', borderBottom: '1px solid var(--color-neutral-200)', boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-2 px-3 py-2.5">

          {/* Back button */}
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 shrink-0 rounded-md hover:bg-neutral-100 px-2 py-1.5 transition-colors"
            style={{ color: 'var(--color-neutral-600)', fontSize: 13, fontWeight: 500 }}
            title="До форм"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6"/>
            </svg>
            <span className="hidden sm:block">АгроФорма</span>
          </button>

          {/* Title + save */}
          <div className="flex-1 min-w-0 px-1">
            <div className="text-sm font-semibold truncate leading-tight" style={{ color: 'var(--color-neutral-800)', fontFamily: 'var(--font-display)' }}>
              {docTitle}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <SaveIndicator status={saveStatus} />
              <span className="text-xs px-1.5 py-0.5 rounded-full leading-tight" style={{
                background: fy.status === 'final' ? 'var(--color-success-50)' : 'rgba(212,162,63,0.12)',
                color: fy.status === 'final' ? 'var(--color-success-600)' : 'var(--color-accent-700)',
              }}>
                {fy.status === 'final' ? 'Фіналізовано' : 'Чернетка'}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 shrink-0">
            {isReadonly && (
              <span className="text-xs px-2 py-1 rounded hidden sm:block" style={{ background: 'var(--color-neutral-100)', color: 'var(--color-neutral-500)' }}>
                Тільки перегляд
              </span>
            )}
            <button
              className="hidden sm:block text-xs px-2 py-1.5 rounded transition-colors disabled:opacity-50"
              style={{ color: 'var(--color-neutral-600)' }}
              onClick={() => handleExport('pdf')}
              disabled={!!exportLoading}
              title={exportError && exportLoading === null ? exportError : undefined}
              onMouseOver={e => (e.currentTarget.style.background = 'var(--color-neutral-100)')}
              onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
            >
              {exportLoading === 'pdf' ? '...' : 'PDF'}
            </button>
            {!isReadonly && (
              <button
                onClick={() => setShowShare(true)}
                className="hidden sm:block text-xs px-2 py-1.5 rounded transition-colors"
                style={{ color: 'var(--color-neutral-600)' }}
                onMouseOver={e => (e.currentTarget.style.background = 'var(--color-neutral-100)')}
                onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
              >
                Доступ
              </button>
            )}
            {exportError && (
              <span className="text-xs hidden sm:block" style={{ color: 'var(--color-danger-500)' }} title={exportError}>⚠</span>
            )}
            {!isReadonly && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="w-8 h-8 flex items-center justify-center rounded transition-colors"
                style={{ color: 'var(--color-neutral-400)' }}
                title="Видалити форму"
                onMouseOver={e => { e.currentTarget.style.background = 'var(--color-danger-50)'; e.currentTarget.style.color = 'var(--color-danger-500)' }}
                onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-neutral-400)' }}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
            <button
              onClick={() => navigate('/profile')}
              className="w-8 h-8 rounded-full text-white text-sm font-bold flex items-center justify-center ml-1 hover:opacity-90 shrink-0"
              style={{ background: 'var(--color-primary-600)', fontFamily: 'var(--font-display)' }}
              title={`${user?.full_name || user?.email} — Профіль`}
            >
              {initials}
            </button>
          </div>
        </div>

        {/* Desktop tab strip — hidden on mobile (replaced by bottom nav) */}
        <div className="hidden sm:flex overflow-x-auto border-t px-2" style={{ borderColor: 'var(--color-neutral-100)' }}>
          {allTabs.map((tab) => (
            <button
              key={tab}
              className="px-3 py-2.5 text-xs whitespace-nowrap border-b-2 transition-colors font-medium"
              style={{
                borderColor: activeTab === tab ? 'var(--color-primary-600)' : 'transparent',
                color: activeTab === tab ? 'var(--color-primary-700)' : 'var(--color-neutral-500)',
                fontWeight: activeTab === tab ? 600 : 500,
              }}
              onClick={() => setActiveTab(tab)}
              onMouseOver={e => { if (activeTab !== tab) { e.currentTarget.style.color = 'var(--color-neutral-800)'; e.currentTarget.style.background = 'var(--color-neutral-50)' } }}
              onMouseOut={e => { if (activeTab !== tab) { e.currentTarget.style.color = 'var(--color-neutral-500)'; e.currentTarget.style.background = 'transparent' } }}
            >
              {TAB_LABELS[tab] ?? tab}
            </button>
          ))}
        </div>
      </header>

      {/* Validation banner */}
      {validationIssues && validationIssues.issues.length > 0 && (
        <ValidationBanner issues={validationIssues.issues} />
      )}

      {/* ── Content area ── */}
      <main className="flex-1 pb-20 sm:pb-8 sm:p-6 p-3">
        <fieldset disabled={isReadonly} className="contents">
          <div className="sm:max-w-4xl sm:mx-auto bg-white rounded-lg sm:shadow-card min-h-[60vh]" style={{ border: '1px solid var(--color-neutral-200)' }}>
            {allTabs.map(tab => (
              <div key={tab} className={activeTab === tab ? '' : 'hidden'}>
                {mountedTabs.has(tab) && (
                  <Suspense fallback={
                    <div className="p-12 text-center text-sm animate-pulse" style={{ color: 'var(--color-neutral-400)' }}>Завантаження...</div>
                  }>
                    {tab === 'general'  && <GeneralInfoTab />}
                    {tab === 'margin'   && <MarginIncomeTab />}
                    {tab === 'crop'     && <CropTab />}
                    {tab === 'dairy'    && <DairyTab />}
                    {tab === 'bulls'    && <BullsTab />}
                    {tab === 'swine'    && <SwineTab />}
                    {tab === 'poultry'  && <PoultryTab />}
                    {tab === 'bees'     && <BeesTab />}
                    {tab === 'analysis' && <AnalysisTab />}
                  </Suspense>
                )}
              </div>
            ))}
          </div>
        </fieldset>
      </main>

      {/* ── Mobile bottom nav — visible only on small screens ── */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe" style={{
        background: '#fff',
        borderTop: '1px solid var(--color-neutral-200)',
        boxShadow: '0 -4px 16px rgba(22,30,24,0.06)',
        display: 'flex',
        paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
      }}>
        {BOTTOM_NAV_TABS.map(item => {
          const isActive = activeTab === item.id && allTabs.includes(item.id)
          const isDisabled = !allTabs.includes(item.id)
          return (
            <button
              key={item.id}
              onClick={() => !isDisabled && setActiveTab(item.id)}
              disabled={isDisabled}
              style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
                gap: 2, padding: '8px 4px 4px', border: 0, background: 'transparent',
                color: isDisabled ? 'var(--color-neutral-300)' : isActive ? 'var(--color-primary-700)' : 'var(--color-neutral-500)',
                cursor: isDisabled ? 'not-allowed' : 'pointer',
              }}
            >
              <span style={{
                padding: '3px 12px', borderRadius: 999,
                background: isActive ? 'var(--color-primary-50)' : 'transparent',
                fontSize: 18, lineHeight: 1,
              }}>{item.emoji}</span>
              <span style={{ fontSize: 10, fontWeight: isActive ? 600 : 500, lineHeight: 1 }}>{item.label}</span>
            </button>
          )
        })}
        {/* "Ще" button — navigate back to dashboard */}
        <button
          onClick={() => navigate('/dashboard')}
          style={{
            flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
            gap: 2, padding: '8px 4px 4px', border: 0, background: 'transparent',
            color: 'var(--color-neutral-500)', cursor: 'pointer',
          }}
        >
          <span style={{ padding: '3px 12px', borderRadius: 999, fontSize: 18, lineHeight: 1 }}>🏠</span>
          <span style={{ fontSize: 10, fontWeight: 500, lineHeight: 1 }}>Дашборд</span>
        </button>
      </nav>

      {showDeleteConfirm && (
        <DeleteConfirmModal
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate()}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}

      {showShare && (
        <ShareModal
          formId={resolvedYearId!}
          formName={docTitle}
          onClose={() => setShowShare(false)}
        />
      )}
    </div>
  )
}
