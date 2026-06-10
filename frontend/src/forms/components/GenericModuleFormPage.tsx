import { useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useQuery } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiClient } from '@/api/client'
import { useAutosave } from '../hooks/useAutosave'
import { ExportMenu } from './ExportMenu'
import { ShareModal } from '../../pages/ShareModal'

export interface FieldDef {
  name: string
  label: string
  required?: boolean
  defaultValue?: string
  group?: string
  type?: 'number' | 'text' | 'integer'
}

interface Props {
  moduleName: string
  fields: FieldDef[]
  resultKeys?: string[]
}

function formatNum(v: unknown): string {
  if (v == null) return '—'
  const n = Number(v)
  if (isNaN(n)) return String(v)
  return n.toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function GenericModuleFormPage({ moduleName, fields, resultKeys }: Props) {
  const { t } = useTranslation()
  const { formId } = useParams<{ formId: string }>()
  const navigate = useNavigate()
  const [calcResult, setCalcResult] = useState<Record<string, unknown> | null>(null)
  const [showShare, setShowShare] = useState(false)

  const { data: myForms = [] } = useQuery<{ id: string; name: string; role: string }[]>({
    queryKey: ['my-forms'],
    queryFn: () => apiClient.get('/api/v1/my-forms').then(r => r.data),
    staleTime: 60_000,
  })
  const currentForm = myForms.find(f => f.id === formId)
  const isOwner = currentForm?.role === 'owner'
  const formName = currentForm?.name ?? moduleName

  const defaultValues = Object.fromEntries(
    fields.map((f) => [f.name, f.defaultValue ?? '0'])
  )

  const { register, watch } = useForm({ defaultValues })

  const saveFn = useCallback(
    async (data: Record<string, string>) => {
      if (!formId) return
      const requiredField = fields.find((f) => f.required)
      if (requiredField && !data[requiredField.name]) return
      const payload = Object.fromEntries(
        fields.map((f) => [f.name, data[f.name] || (f.type === 'integer' ? '0' : '0')])
      )
      const res = await apiClient.post(`/api/v1/forms/${formId}/save`, payload)
      setCalcResult(res.data as Record<string, unknown>)
    },
    [formId, fields]
  )

  const { status, lastSavedAt } = useAutosave(watch(), saveFn, 1000)

  const statusLabel = {
    idle: '',
    saving: t('forms.saving'),
    saved: lastSavedAt ? `${t('forms.saved')} ${lastSavedAt.toLocaleTimeString('uk-UA')}` : t('forms.saved'),
    error: 'Помилка збереження',
    conflict: t('forms.conflict'),
  }[status]

  const groups = [...new Set(fields.map((f) => f.group ?? 'Основні'))]

  const displayKeys = resultKeys ?? ['revenue', 'variable_costs', 'gm', 'gm1', 'gm2', 'gm3', 'profit']
  const resultLabels: Record<string, string> = {
    revenue: 'Виручка (грн)',
    variable_costs: 'Змінні витрати (грн)',
    gm: 'Маржинальний дохід (грн)',
    gm1: 'МД-I (після праці)',
    gm2: 'МД-II (після амортизації)',
    gm3: 'МД-III (після оренди)',
    profit: 'Прибуток (грн)',
    total_gain_kg: 'Приріст живої маси (кг)',
    total_pigs: 'Всього свиней',
    honey_revenue: 'Виручка від меду',
    wax_revenue: 'Виручка від воску',
    propolis_revenue: 'Виручка від прополісу',
    swarm_revenue: 'Виручка від роїв',
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="text-neutral-500 hover:text-neutral-800 text-sm"
          >
            ← Назад
          </button>
          <h1 className="text-lg font-semibold text-agro-secondary">{moduleName}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-neutral-400">{statusLabel}</span>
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

      <div className="max-w-5xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input form */}
        <div className="lg:col-span-2 space-y-6">
          {groups.map((group) => (
            <div key={group} className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-sm font-semibold text-neutral-600 mb-4 uppercase tracking-wide">
                {group}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {fields
                  .filter((f) => (f.group ?? 'Основні') === group)
                  .map((f) => (
                    <div key={f.name}>
                      <label className="block text-xs font-medium text-neutral-600 mb-1">
                        {f.label}
                        {f.required && <span className="text-red-500 ml-1">*</span>}
                      </label>
                      <input
                        type="number"
                        step={f.type === 'integer' ? '1' : '0.01'}
                        min="0"
                        {...register(f.name)}
                        className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary/30"
                      />
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>

        {/* Results panel */}
        <div className="bg-white rounded-xl shadow-sm p-6 h-fit">
          <h3 className="text-sm font-semibold text-neutral-600 mb-4 uppercase tracking-wide">
            Результати
          </h3>
          {calcResult ? (
            <div className="space-y-3">
              {displayKeys.map((key) =>
                calcResult[key] != null ? (
                  <div key={key} className="flex justify-between items-center border-b border-neutral-100 pb-2">
                    <span className="text-xs text-neutral-500">{resultLabels[key] ?? key}</span>
                    <span className="text-sm font-semibold text-agro-secondary">
                      {formatNum(calcResult[key])}
                    </span>
                  </div>
                ) : null
              )}
            </div>
          ) : (
            <p className="text-xs text-neutral-400">
              Заповніть форму — результати з&apos;являться автоматично
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
