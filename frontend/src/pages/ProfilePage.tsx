import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/useAuth'
import apiClient from '@/api/client'

interface ApiKey {
  id: string
  name: string
  key_prefix: string
  created_at: string
  last_used_at: string | null
  is_active: boolean
}

interface CreatedKey extends ApiKey {
  key: string
}

function fmtDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' })
}

function NewKeyModal({ onClose, onCreated }: { onClose: () => void; onCreated: (k: CreatedKey) => void }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn: (n: string) =>
      apiClient.post<CreatedKey>('/api/v1/api-keys', { name: n }).then(r => r.data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['api-keys'] })
      onCreated(data)
    },
    onError: (e: unknown) => {
      setError((e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Помилка')
    },
  })

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <h3 className="text-base font-semibold mb-4">Новий API ключ</h3>
        <label className="block text-sm text-neutral-700 mb-1">Назва (для що буде використовуватись)</label>
        <input
          autoFocus
          type="text"
          placeholder="Telegram бот, скрипт аналізу..."
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && name.trim() && mutation.mutate(name.trim())}
          className="w-full border border-neutral-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary mb-4"
        />
        {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
        <div className="flex gap-2 justify-end">
          <button onClick={onClose}
            className="px-4 py-2 text-sm text-neutral-600 hover:text-neutral-800">
            Скасувати
          </button>
          <button
            disabled={!name.trim() || mutation.isPending}
            onClick={() => mutation.mutate(name.trim())}
            className="px-4 py-2 text-sm bg-agro-primary text-white rounded hover:bg-agro-primary/90 disabled:opacity-50">
            {mutation.isPending ? 'Створення...' : 'Створити'}
          </button>
        </div>
      </div>
    </div>
  )
}

function ShowKeyModal({ createdKey, onClose }: { createdKey: CreatedKey; onClose: () => void }) {
  const [copied, setCopied] = useState(false)

  const copy = () => {
    navigator.clipboard.writeText(createdKey.key)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-green-600 text-xl">✓</span>
          <h3 className="text-base font-semibold">API ключ створено</h3>
        </div>
        <p className="text-sm text-red-600 font-medium mb-3">
          Збережіть ключ зараз — він більше не буде показаний.
        </p>
        <div className="bg-neutral-900 rounded-lg p-3 flex items-center gap-2 mb-4">
          <code className="text-green-400 text-xs flex-1 break-all font-mono">{createdKey.key}</code>
          <button onClick={copy}
            className="shrink-0 text-xs text-neutral-400 hover:text-white border border-neutral-600 rounded px-2 py-1 transition-colors">
            {copied ? '✓ Скопійовано' : 'Копіювати'}
          </button>
        </div>
        <p className="text-xs text-neutral-500 mb-4">
          Використовуйте в заголовку: <code className="bg-neutral-100 px-1 rounded">Authorization: Bearer {createdKey.key_prefix}...</code>
        </p>
        <button onClick={onClose}
          className="w-full py-2 bg-agro-primary text-white rounded hover:bg-agro-primary/90 text-sm font-medium">
          Зрозуміло, ключ збережено
        </button>
      </div>
    </div>
  )
}

export function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [showNew, setShowNew] = useState(false)
  const [createdKey, setCreatedKey] = useState<CreatedKey | null>(null)

  const { data: keys = [], isLoading } = useQuery({
    queryKey: ['api-keys'],
    queryFn: () => apiClient.get<ApiKey[]>('/api/v1/api-keys').then(r => r.data),
  })

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/v1/api-keys/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['api-keys'] }),
  })

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Header */}
      <header className="bg-white border-b border-neutral-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')}
            className="text-neutral-400 hover:text-neutral-700 text-sm">
            ← Дашборд
          </button>
          <span className="text-neutral-300">/</span>
          <span className="text-sm font-medium text-neutral-700">Профіль</span>
        </div>
        <button onClick={handleLogout}
          className="text-sm text-neutral-500 hover:text-red-600">
          Вийти
        </button>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-8">

        {/* User info */}
        <section className="bg-white rounded-xl border border-neutral-200 p-6">
          <h2 className="text-base font-semibold text-neutral-800 mb-4">Обліковий запис</h2>
          <div className="space-y-2 text-sm">
            <div className="flex gap-3">
              <span className="w-24 text-neutral-500 shrink-0">Ім'я</span>
              <span className="font-medium">{user?.full_name}</span>
            </div>
            <div className="flex gap-3">
              <span className="w-24 text-neutral-500 shrink-0">Email</span>
              <span className="font-medium">{user?.email}</span>
            </div>
          </div>
        </section>

        {/* API Keys */}
        <section className="bg-white rounded-xl border border-neutral-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-base font-semibold text-neutral-800">API ключі</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Для доступу до API поза браузером — скрипти, Telegram бот, інтеграції.
              </p>
            </div>
            <button
              onClick={() => setShowNew(true)}
              className="px-3 py-1.5 text-sm bg-agro-primary text-white rounded-lg hover:bg-agro-primary/90 shrink-0">
              + Новий ключ
            </button>
          </div>

          <div className="mt-4 text-xs bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-blue-700 mb-4">
            <strong>Як використовувати:</strong>{' '}
            <code className="font-mono">Authorization: Bearer agf_ваш_ключ</code>
          </div>

          {isLoading ? (
            <div className="text-sm text-neutral-400 py-4 text-center">Завантаження...</div>
          ) : keys.length === 0 ? (
            <div className="text-sm text-neutral-400 py-6 text-center border-2 border-dashed border-neutral-200 rounded-lg">
              Ключів ще немає. Створіть перший для Telegram бота.
            </div>
          ) : (
            <div className="space-y-2">
              {keys.map(k => (
                <div key={k.id}
                  className={`flex items-center gap-3 px-3 py-3 rounded-lg border ${k.is_active ? 'border-neutral-200 bg-white' : 'border-neutral-100 bg-neutral-50 opacity-60'}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{k.name}</span>
                      {!k.is_active && (
                        <span className="text-xs bg-neutral-200 text-neutral-500 px-1.5 py-0.5 rounded">відкликано</span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-400 mt-0.5 flex gap-3">
                      <span><code className="font-mono">{k.key_prefix}…</code></span>
                      <span>Створено: {fmtDate(k.created_at)}</span>
                      <span>Використано: {fmtDate(k.last_used_at)}</span>
                    </div>
                  </div>
                  {k.is_active && (
                    <button
                      onClick={() => {
                        if (confirm(`Відкликати ключ «${k.name}»? Він перестане працювати.`)) {
                          revokeMutation.mutate(k.id)
                        }
                      }}
                      disabled={revokeMutation.isPending}
                      className="shrink-0 text-xs text-neutral-400 hover:text-red-600 border border-neutral-200 rounded px-2 py-1">
                      Відкликати
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Quick start for bot */}
        <section className="bg-white rounded-xl border border-neutral-200 p-6">
          <h2 className="text-base font-semibold text-neutral-800 mb-3">Швидкий старт для бота</h2>
          <div className="text-xs text-neutral-600 space-y-3">
            <div>
              <p className="font-medium text-neutral-700 mb-1">1. Отримати список форм</p>
              <pre className="bg-neutral-900 text-green-400 rounded p-3 overflow-x-auto font-mono text-xs leading-relaxed">{`GET https://agro-forma.pp.ua/api/v1/my-forms
Authorization: Bearer agf_ваш_ключ`}</pre>
            </div>
            <div>
              <p className="font-medium text-neutral-700 mb-1">2. Отримати дані форми</p>
              <pre className="bg-neutral-900 text-green-400 rounded p-3 overflow-x-auto font-mono text-xs leading-relaxed">{`GET https://agro-forma.pp.ua/api/v1/my-forms/{form_id}/data
Authorization: Bearer agf_ваш_ключ`}</pre>
            </div>
            <div>
              <p className="font-medium text-neutral-700 mb-1">3. Маржинальний дохід (підсумок)</p>
              <pre className="bg-neutral-900 text-green-400 rounded p-3 overflow-x-auto font-mono text-xs leading-relaxed">{`GET https://agro-forma.pp.ua/api/v1/my-forms/{form_id}/margin-summary
Authorization: Bearer agf_ваш_ключ`}</pre>
            </div>
            <p className="text-neutral-400">
              Повна документація API: <code className="bg-neutral-100 px-1 rounded">https://agro-forma.pp.ua/api/docs</code>
            </p>
          </div>
        </section>
      </div>

      {showNew && (
        <NewKeyModal
          onClose={() => setShowNew(false)}
          onCreated={(k) => { setShowNew(false); setCreatedKey(k) }}
        />
      )}
      {createdKey && (
        <ShowKeyModal createdKey={createdKey} onClose={() => setCreatedKey(null)} />
      )}
    </div>
  )
}
