import { useCallback, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { useAutosave } from '../hooks/useAutosave'
import { cropSchema, type CropFormValues } from './schema'
import { ExportMenu } from '../components/ExportMenu'
import { GeneralTab } from './tabs/GeneralTab'
import { MarginTab } from './tabs/MarginTab'
import { FixedAssetsTab } from './tabs/FixedAssetsTab'
import { AnalysisTab } from './tabs/AnalysisTab'
import { ShareModal } from '../../pages/ShareModal'

const TABS = [
  { id: 'general', label: 'Загальні' },
  { id: 'margin', label: 'Маржинальний дохід' },
  { id: 'assets', label: 'Основні засоби' },
  { id: 'analysis', label: 'Аналіз' },
] as const

type TabId = (typeof TABS)[number]['id']

export function CropFormPage() {
  const { t } = useTranslation()
  const { formId } = useParams<{ formId: string }>()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<TabId>('general')
  const [calcResult, setCalcResult] = useState<Record<string, string> | null>(null)
  const [showShare, setShowShare] = useState(false)

  const { data: myForms = [] } = useQuery<{ id: string; name: string; role: string }[]>({
    queryKey: ['my-forms'],
    queryFn: () => apiClient.get('/api/v1/my-forms').then(r => r.data),
    staleTime: 60_000,
  })
  const currentForm = myForms.find(f => f.id === formId)
  const isOwner = currentForm?.role === 'owner'
  const formName = currentForm?.name ?? 'Рослинництво'

  const methods = useForm<CropFormValues>({
    resolver: zodResolver(cropSchema),
    mode: 'onChange',
    defaultValues: {
      crop_name: '',
      area_ha: '0',
      yield_main_qha: '0',
      price_main: '0',
      yield_by_product: '0',
      price_by_product: '0',
      seed_cost_ha: '0',
      fertilizer_n_cost_ha: '0',
      fertilizer_p_cost_ha: '0',
      fertilizer_k_cost_ha: '0',
      pesticide_cost_ha: '0',
      machinery_cost_ha: '0',
      drying_cost_ha: '0',
      other_variable_cost_ha: '0',
      land_rent_ha: '0',
      depreciation_ha: '0',
      labor_cost_ha: '0',
      tax_ha: '0',
    },
  })

  const saveFn = useCallback(async (data: CropFormValues) => {
    if (!formId) return
    const areaHa = parseFloat(data.area_ha || '0')
    const priceMain = parseFloat(data.price_main || '0')
    if (!data.crop_name || areaHa <= 0 || priceMain <= 0) return
    const res = await apiClient.post(`/api/v1/forms/${formId}/save`, data)
    setCalcResult(res.data as Record<string, string>)
  }, [formId])

  const { status, lastSavedAt } = useAutosave(methods.watch(), saveFn, 1000)

  const statusLabel = {
    idle: '',
    saving: t('forms.saving'),
    saved: lastSavedAt ? `${t('forms.saved')} ${lastSavedAt.toLocaleTimeString('uk-UA')}` : t('forms.saved'),
    error: 'Помилка збереження',
    conflict: t('forms.conflict'),
  }[status]

  return (
    <FormProvider {...methods}>
      <div className="min-h-screen bg-neutral-50">
        {/* Header */}
        <header className="bg-white border-b border-neutral-200 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate(-1)} className="text-neutral-500 hover:text-neutral-800">
              ← Назад
            </button>
            <h1 className="text-h4 font-semibold text-neutral-800">Рослинництво</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className={`text-caption ${status === 'conflict' ? 'text-red-600' : 'text-neutral-500'}`}>
              {statusLabel}
            </span>
            {isOwner && formId && (
              <button
                onClick={() => setShowShare(true)}
                title="Поділитися"
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-neutral-600 border border-neutral-200 rounded-md hover:border-agro-primary hover:text-agro-primary transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                  <path d="M11 5a3 3 0 11-6 0 3 3 0 016 0zM2.046 15.253c-.058.468.172.92.57 1.1a10.956 10.956 0 004.884 1.14 10.956 10.956 0 004.884-1.14.75.75 0 00.57-1.1 7.494 7.494 0 00-10.907 0zM15.75 7.5a.75.75 0 00-1.5 0v2.25H12a.75.75 0 000 1.5h2.25v2.25a.75.75 0 001.5 0V11.25H18a.75.75 0 000-1.5h-2.25V7.5z" />
                </svg>
                Доступ
              </button>
            )}
            {formId && <ExportMenu formId={formId} />}
          </div>
        </header>

        {showShare && formId && (
          <ShareModal formId={formId} formName={formName} onClose={() => setShowShare(false)} />
        )}

        {/* Tabs */}
        <div className="bg-white border-b border-neutral-200 px-6">
          <div className="flex gap-0">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-agro-primary text-agro-primary'
                    : 'border-transparent text-neutral-600 hover:text-neutral-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <main className="max-w-4xl mx-auto py-6 px-4">
          {activeTab === 'general' && <GeneralTab />}
          {activeTab === 'margin' && <MarginTab />}
          {activeTab === 'assets' && <FixedAssetsTab />}
          {activeTab === 'analysis' && <AnalysisTab result={calcResult as Record<string, string> | undefined} />}
        </main>
      </div>
    </FormProvider>
  )
}
