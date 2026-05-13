import { useCallback, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiClient } from '@/api/client'
import { useAutosave } from '../hooks/useAutosave'
import { cropSchema, type CropFormValues } from './schema'
import { GeneralTab } from './tabs/GeneralTab'
import { MarginTab } from './tabs/MarginTab'
import { FixedAssetsTab } from './tabs/FixedAssetsTab'
import { AnalysisTab } from './tabs/AnalysisTab'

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

  const methods = useForm<CropFormValues>({
    resolver: zodResolver(cropSchema),
    mode: 'onChange',
    defaultValues: {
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
    const res = await apiClient.post(`/api/v1/calc/preview`, {
      module: 'crop',
      methodology: 'ufmd-2024.1',
      data,
    })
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
          <span className={`text-caption ${status === 'conflict' ? 'text-red-600' : 'text-neutral-500'}`}>
            {statusLabel}
          </span>
        </header>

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
