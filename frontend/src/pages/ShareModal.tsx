import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'

interface Share {
  id: string
  email: string
  full_name: string
  role: 'viewer' | 'editor'
  shared_at: string
}

const ROLE_LABEL: Record<string, string> = {
  viewer: 'Перегляд',
  editor: 'Редагування',
}

export function ShareModal({ formId, formName, onClose }: {
  formId: string
  formName: string
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'viewer' | 'editor'>('editor')
  const [error, setError] = useState<string | null>(null)

  const { data: shares = [], isLoading } = useQuery<Share[]>({
    queryKey: ['shares', formId],
    queryFn: () => apiClient.get(`/api/v1/my-forms/${formId}/shares`).then(r => r.data),
  })

  const addMutation = useMutation({
    mutationFn: () => apiClient.post(`/api/v1/my-forms/${formId}/shares`, { email: email.trim(), role }).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['shares', formId] })
      setEmail('')
      setError(null)
    },
    onError: (err: unknown) => {
      const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 404 || detail === 'Not Found') {
        setError('Користувача з таким email не знайдено')
      } else {
        setError(detail ?? 'Помилка')
      }
    },
  })

  const changeMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      apiClient.patch(`/api/v1/my-forms/${formId}/shares/${id}`, { role }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shares', formId] }),
  })

  const removeMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/v1/my-forms/${formId}/shares/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shares', formId] }),
  })

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setError(null)
    addMutation.mutate()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 space-y-5"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-800">Доступ до форми</h2>
            <p className="text-xs text-neutral-400 mt-0.5 truncate max-w-xs">{formName}</p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 text-xl leading-none">✕</button>
        </div>

        {/* Add new share */}
        <form onSubmit={handleAdd} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="email"
              placeholder="Email користувача"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="flex-1 text-sm border border-neutral-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary focus:border-transparent"
              required
            />
            <select
              value={role}
              onChange={e => setRole(e.target.value as 'viewer' | 'editor')}
              className="text-sm border border-neutral-300 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary"
            >
              <option value="editor">Редагування</option>
              <option value="viewer">Перегляд</option>
            </select>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={addMutation.isPending || !email.trim()}
            className="w-full bg-agro-primary text-white text-sm py-2 rounded-lg font-medium hover:bg-agro-primary-600 disabled:opacity-50 transition-colors"
          >
            {addMutation.isPending ? 'Надсилання…' : 'Надати доступ'}
          </button>
        </form>

        <hr className="border-neutral-100" />

        {/* Current shares */}
        <div className="space-y-1">
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Хто має доступ</p>
          {isLoading && <p className="text-sm text-neutral-400">Завантаження…</p>}
          {!isLoading && shares.length === 0 && (
            <p className="text-sm text-neutral-400">Ніхто ще не має доступу до цієї форми.</p>
          )}
          {shares.map(s => (
            <div key={s.id} className="flex items-center gap-3 py-2 border-b border-neutral-50 last:border-0">
              <div className="w-8 h-8 rounded-full bg-agro-primary/10 flex items-center justify-center text-agro-primary text-sm font-semibold shrink-0">
                {s.full_name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-neutral-800 truncate">{s.full_name}</p>
                <p className="text-xs text-neutral-400 truncate">{s.email}</p>
              </div>
              <select
                value={s.role}
                onChange={e => changeMutation.mutate({ id: s.id, role: e.target.value })}
                className="text-xs border border-neutral-200 rounded-md px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-agro-primary"
              >
                <option value="editor">Редагування</option>
                <option value="viewer">Перегляд</option>
              </select>
              <button
                onClick={() => removeMutation.mutate(s.id)}
                disabled={removeMutation.isPending}
                className="text-neutral-300 hover:text-red-500 transition-colors text-lg leading-none"
                title="Забрати доступ"
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        <p className="text-xs text-neutral-400">
          <span className="font-medium">Редагування</span> — може заповнювати і зберігати форму.{' '}
          <span className="font-medium">Перегляд</span> — тільки читає дані.
        </p>
      </div>
    </div>
  )
}
