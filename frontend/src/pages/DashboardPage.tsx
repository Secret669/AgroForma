import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/useAuth'
import apiClient from '@/api/client'
import { ShareModal } from './ShareModal'

interface MyForm {
  id: string
  name: string
  year: number
  status: 'draft' | 'final'
  active_modules: string[]
  updated_at: string
  role: 'owner' | 'editor' | 'viewer'
  shared_by_name: string | null
}

const MODULE_LABELS: Record<string, string> = {
  crop: 'Рослинництво',
  dairy: 'Молочна ВРХ',
  bulls: 'Бички',
  swine: 'Свині',
  poultry: 'Птахівництво',
  bees: 'Бджільництво',
}

const MODULE_ICONS: Record<string, string> = {
  crop: '🌱',
  dairy: '🐄',
  bulls: '🐂',
  swine: '🐷',
  poultry: '🐔',
  bees: '🐝',
}

const ALL_MODULES = ['crop', 'dairy', 'bulls', 'swine', 'poultry', 'bees']

function CreateFormModal({ onClose, onCreate }: {
  onClose: () => void
  onCreate: (form: MyForm) => void
}) {
  const [name, setName] = useState('')
  const [year, setYear] = useState(new Date().getFullYear())
  const [selectedModules, setSelectedModules] = useState<string[]>(['crop'])
  const [error, setError] = useState<string | null>(null)

  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: (data: { name: string; year: number; modules: string[] }) =>
      apiClient.post<MyForm>('/api/v1/my-forms', data).then(r => r.data),
    onSuccess: (form) => {
      qc.invalidateQueries({ queryKey: ['my-forms'] })
      onCreate(form)
    },
    onError: (e: unknown) => setError((e as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Помилка'),
  })

  const toggleModule = (m: string) => {
    setSelectedModules(prev =>
      prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]
    )
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <h2 className="font-semibold text-neutral-900">Нова форма</h2>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-700 text-lg leading-none">✕</button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Назва господарства</label>
            <input
              className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary/30"
              placeholder="Наприклад: ФГ Петренко"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Рік</label>
            <input
              type="number"
              min={2000}
              max={2099}
              className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary/30"
              value={year}
              onChange={e => setYear(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-2">Галузі (можна змінити пізніше)</label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_MODULES.map(m => (
                <label key={m} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors text-sm ${
                  selectedModules.includes(m)
                    ? 'border-agro-primary bg-agro-primary/5 text-agro-primary'
                    : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                }`}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={selectedModules.includes(m)}
                    onChange={() => toggleModule(m)}
                  />
                  <span>{MODULE_ICONS[m]}</span>
                  <span className="truncate">{MODULE_LABELS[m]}</span>
                </label>
              ))}
            </div>
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
        <div className="px-5 py-4 border-t border-neutral-100 flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100"
          >
            Скасувати
          </button>
          <button
            onClick={() => mutation.mutate({ name, year, modules: selectedModules })}
            disabled={!name.trim() || mutation.isPending}
            className="px-4 py-2 text-sm bg-agro-primary text-white rounded-lg hover:bg-agro-primary/90 disabled:opacity-50 font-medium"
          >
            {mutation.isPending ? 'Створення…' : 'Створити'}
          </button>
        </div>
      </div>
    </div>
  )
}

function FormCardMenu({ isOwner, onDelete, onDuplicate, onRename }: {
  isOwner: boolean
  onDelete: () => void
  onDuplicate: () => void
  onRename: () => void
}) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, right: 0 })
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        btnRef.current && !btnRef.current.contains(e.target as Node)
      ) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (btnRef.current) {
      const r = btnRef.current.getBoundingClientRect()
      setPos({ top: r.bottom + 4, right: window.innerWidth - r.right })
    }
    setOpen(o => !o)
  }

  return (
    <div onClick={e => e.stopPropagation()}>
      <button
        ref={btnRef}
        onClick={handleOpen}
        className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-neutral-200 text-neutral-400 transition-opacity"
        title="Більше дій"
      >
        ⋮
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          style={{ position: 'fixed', top: pos.top, right: pos.right, zIndex: 9999 }}
          className="bg-white border border-neutral-200 rounded-lg shadow-lg py-1 min-w-[160px]"
          onClick={e => e.stopPropagation()}
        >
          {isOwner && (
            <button
              onClick={() => { onRename(); setOpen(false) }}
              className="w-full text-left px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
            >
              Перейменувати
            </button>
          )}
          {isOwner && (
            <button
              onClick={() => { onDuplicate(); setOpen(false) }}
              className="w-full text-left px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
            >
              Дублювати
            </button>
          )}
          {isOwner && (
            <button
              onClick={() => {
                if (window.confirm('Видалити форму? Всі дані будуть втрачені безповоротно.')) {
                  onDelete()
                }
                setOpen(false)
              }}
              className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
            >
              Видалити
            </button>
          )}
        </div>,
        document.body
      )}
    </div>
  )
}

const ROLE_BADGE: Record<string, { label: string; cls: string }> = {
  editor: { label: 'Редагування', cls: 'bg-blue-50 text-blue-600' },
  viewer: { label: 'Перегляд', cls: 'bg-neutral-100 text-neutral-500' },
}

function FormCard({ form, onClick, onDelete, onDuplicate, onShare, onRename }: {
  form: MyForm
  onClick: () => void
  onDelete: () => void
  onDuplicate: () => void
  onShare: () => void
  onRename: () => void
}) {
  const date = new Date(form.updated_at).toLocaleDateString('uk', { day: '2-digit', month: 'short', year: 'numeric' })
  const isOwner = form.role === 'owner'
  const badge = form.role !== 'owner' ? ROLE_BADGE[form.role] : null

  return (
    <div
      className="group bg-white rounded-xl overflow-hidden cursor-pointer select-none transition-all"
      style={{ border: '1px solid var(--color-neutral-200)', boxShadow: 'var(--shadow-card)' }}
      onClick={onClick}
      onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--color-primary-300)'; e.currentTarget.style.boxShadow = 'var(--shadow-hover)' }}
      onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--color-neutral-200)'; e.currentTarget.style.boxShadow = 'var(--shadow-card)' }}
    >
      {/* Thumbnail */}
      <div className="relative border-b h-40 flex items-center justify-center overflow-hidden transition-colors" style={{ background: 'var(--color-neutral-25)', borderColor: 'var(--color-neutral-200)' }}>
        <div className="w-24 h-32 bg-white shadow-sm rounded-md border p-2.5 flex flex-col gap-1.5" style={{ borderColor: 'var(--color-neutral-200)' }}>
          <div className="h-2 rounded-full w-full" style={{ background: 'var(--color-primary-300)' }} />
          <div className="h-1.5 rounded-full w-4/5" style={{ background: 'var(--color-neutral-200)' }} />
          <div className="h-px my-0.5" style={{ background: 'var(--color-neutral-100)' }} />
          <div className="h-1.5 rounded-full w-full" style={{ background: 'var(--color-neutral-200)' }} />
          <div className="h-1.5 rounded-full w-5/6" style={{ background: 'var(--color-neutral-200)' }} />
          <div className="h-1.5 rounded-full w-3/4" style={{ background: 'var(--color-neutral-200)' }} />
          <div className="h-px my-0.5" style={{ background: 'var(--color-neutral-100)' }} />
          <div className="h-1.5 rounded-full w-full" style={{ background: 'var(--color-neutral-100)' }} />
          <div className="h-1.5 rounded-full w-4/5" style={{ background: 'var(--color-neutral-100)' }} />
          <div className="h-1.5 rounded-full w-5/6" style={{ background: 'var(--color-neutral-100)' }} />
        </div>

        {/* Status badge */}
        <span className="absolute top-2 left-2 text-[10px] px-1.5 py-0.5 rounded-full font-semibold leading-tight" style={{
          background: form.status === 'final' ? 'var(--color-success-50)' : 'rgba(212,162,63,0.12)',
          color: form.status === 'final' ? 'var(--color-success-600)' : 'var(--color-accent-700)',
        }}>
          {form.status === 'final' ? 'Фінал' : 'Чернетка'}
        </span>

        {/* Year */}
        <span className="absolute top-2 right-2 text-[11px] font-bold font-mono" style={{ color: 'var(--color-neutral-400)' }}>
          {form.year}
        </span>

        {/* Module icons */}
        <div className="absolute bottom-2 left-2 flex gap-0.5">
          {form.active_modules.slice(0, 5).map(m => (
            <span key={m} className="text-base leading-none" title={MODULE_LABELS[m]}>
              {MODULE_ICONS[m]}
            </span>
          ))}
          {form.active_modules.length === 0 && (
            <span className="text-xs" style={{ color: 'var(--color-neutral-400)' }}>Без галузей</span>
          )}
        </div>

        {isOwner && (
          <div className="absolute bottom-1.5 right-1.5">
            <FormCardMenu isOwner={isOwner} onDelete={onDelete} onDuplicate={onDuplicate} onRename={onRename} />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-3 py-2.5">
        <div className="flex items-start justify-between gap-1">
          <div className="text-sm font-semibold truncate leading-snug" style={{ color: 'var(--color-neutral-800)', fontFamily: 'var(--font-display)' }}>{form.name}</div>
          {isOwner && (
            <button
              onClick={e => { e.stopPropagation(); onShare() }}
              title="Поділитися"
              className="shrink-0 mt-0.5 transition-colors"
              style={{ color: 'var(--color-neutral-400)' }}
              onMouseOver={e => e.currentTarget.style.color = 'var(--color-primary-600)'}
              onMouseOut={e => e.currentTarget.style.color = 'var(--color-neutral-400)'}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path d="M11 5a3 3 0 11-6 0 3 3 0 016 0zM2.046 15.253c-.058.468.172.92.57 1.1a10.956 10.956 0 004.884 1.14 10.956 10.956 0 004.884-1.14.75.75 0 00.57-1.1 7.494 7.494 0 00-10.907 0zM15.75 7.5a.75.75 0 00-1.5 0v2.25H12a.75.75 0 000 1.5h2.25v2.25a.75.75 0 001.5 0V11.25H18a.75.75 0 000-1.5h-2.25V7.5z" />
              </svg>
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-xs" style={{ color: 'var(--color-neutral-400)' }}>Відкрито: {date}</span>
          {badge && (
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${badge.cls}`}>
              {badge.label}
            </span>
          )}
        </div>
        {form.shared_by_name && (
          <p className="text-[10px] truncate mt-0.5" style={{ color: 'var(--color-neutral-400)' }}>від {form.shared_by_name}</p>
        )}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [filterModule, setFilterModule] = useState<string | null>(null)
  const [filterShared, setFilterShared] = useState(false)
  const [search, setSearch] = useState('')
  const [shareFormId, setShareFormId] = useState<string | null>(null)
  const [renameForm, setRenameForm] = useState<MyForm | null>(null)
  const [renameName, setRenameName] = useState('')

  const { data: forms = [], isLoading } = useQuery<MyForm[]>({
    queryKey: ['my-forms'],
    queryFn: () => apiClient.get<MyForm[]>('/api/v1/my-forms').then(r => r.data),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/v1/my-forms/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-forms'] }),
  })

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => apiClient.post<MyForm>(`/api/v1/my-forms/${id}/duplicate`).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-forms'] }),
  })

  const renameMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      apiClient.patch<MyForm>(`/api/v1/my-forms/${id}`, { name }).then(r => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-forms'] }); setRenameForm(null) },
  })

  const sharedCount = forms.filter(f => f.role !== 'owner').length

  const filtered = forms.filter(f => {
    if (filterShared && f.role === 'owner') return false
    if (filterModule && !f.active_modules.includes(filterModule)) return false
    if (search.trim() && !f.name.toLowerCase().includes(search.trim().toLowerCase())) return false
    return true
  })

  const initials = (user?.full_name || user?.email || '?')[0].toUpperCase()
  const shareForm = forms.find(f => f.id === shareFormId)

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--color-neutral-25)' }}>
      {/* Header */}
      <header className="sticky top-0 z-40" style={{ background: '#fff', borderBottom: '1px solid var(--color-neutral-200)', boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-3 px-4 py-3">
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 17, color: 'var(--color-primary-700)', letterSpacing: '-0.02em' }} className="shrink-0">
            АгроФорма
          </span>

          <div className="flex-1 max-w-xs mx-2">
            <input
              type="search"
              placeholder="Пошук за назвою…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full text-sm rounded-lg px-3 py-1.5 focus:outline-none placeholder-neutral-400"
              style={{
                background: 'var(--color-neutral-100)',
                border: '1px solid transparent',
                color: 'var(--color-neutral-800)',
              }}
              onFocus={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.border = '1px solid var(--color-neutral-300)' }}
              onBlur={e => { e.currentTarget.style.background = 'var(--color-neutral-100)'; e.currentTarget.style.border = '1px solid transparent' }}
            />
          </div>

          <span className="text-sm hidden sm:block truncate max-w-[200px]" style={{ color: 'var(--color-neutral-500)' }}>
            {user?.full_name || user?.email}
          </span>
          <button
            onClick={() => navigate('/profile')}
            className="w-8 h-8 rounded-full text-white text-sm font-bold flex items-center justify-center hover:opacity-90 shrink-0"
            style={{ background: 'var(--color-primary-600)', fontFamily: 'var(--font-display)' }}
            title={`${user?.full_name || user?.email} — Профіль`}
          >
            {initials}
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Sidebar */}
        <aside className="w-52 shrink-0 p-3 hidden md:flex flex-col" style={{ background: '#fff', borderRight: '1px solid var(--color-neutral-200)' }}>
          <p className="text-xs font-semibold uppercase tracking-wider px-2 mb-2 mt-1" style={{ color: 'var(--color-neutral-400)', letterSpacing: '0.1em' }}>Галузі</p>

          {[{ id: null, label: 'Всі форми', icon: '📋' }].map(item => {
            const isActive = !filterModule && !filterShared
            return (
              <button
                key="all"
                onClick={() => { setFilterModule(null); setFilterShared(false) }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm mb-0.5 flex items-center gap-2 transition-colors font-medium"
                style={{
                  background: isActive ? 'var(--color-primary-50)' : 'transparent',
                  color: isActive ? 'var(--color-primary-700)' : 'var(--color-neutral-600)',
                  borderLeft: isActive ? '3px solid var(--color-primary-600)' : '3px solid transparent',
                }}
              >
                <span>📋</span>
                <span className="truncate">Всі форми</span>
              </button>
            )
          })}

          {ALL_MODULES.map(m => {
            const isActive = filterModule === m
            return (
              <button
                key={m}
                onClick={() => { setFilterModule(filterModule === m ? null : m); setFilterShared(false) }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm mb-0.5 flex items-center gap-2 transition-colors"
                style={{
                  background: isActive ? 'var(--color-primary-50)' : 'transparent',
                  color: isActive ? 'var(--color-primary-700)' : 'var(--color-neutral-600)',
                  fontWeight: isActive ? 600 : 400,
                  borderLeft: isActive ? '3px solid var(--color-primary-600)' : '3px solid transparent',
                }}
              >
                <span>{MODULE_ICONS[m]}</span>
                <span className="truncate">{MODULE_LABELS[m]}</span>
              </button>
            )
          })}

          {sharedCount > 0 && (
            <>
              <div className="my-2 mx-2" style={{ height: 1, background: 'var(--color-neutral-200)' }} />
              <button
                onClick={() => { setFilterShared(s => !s); setFilterModule(null) }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm mb-0.5 flex items-center gap-2 transition-colors"
                style={{
                  background: filterShared ? 'var(--color-primary-50)' : 'transparent',
                  color: filterShared ? 'var(--color-primary-700)' : 'var(--color-neutral-600)',
                  fontWeight: filterShared ? 600 : 400,
                  borderLeft: filterShared ? '3px solid var(--color-primary-600)' : '3px solid transparent',
                }}
              >
                <span>👥</span>
                <span className="truncate">Поділились зі мною</span>
              </button>
            </>
          )}

          <div className="mt-auto pt-2 mx-2" style={{ borderTop: '1px solid var(--color-neutral-200)' }}>
            <button
              onClick={() => navigate('/profile')}
              className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors"
              style={{ color: 'var(--color-neutral-500)' }}
              onMouseOver={e => e.currentTarget.style.background = 'var(--color-neutral-100)'}
              onMouseOut={e => e.currentTarget.style.background = 'transparent'}
            >
              <span>⚙️</span>
              <span className="truncate">Профіль / API ключі</span>
            </button>
            <button
              onClick={async () => { await logout(); navigate('/login') }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors"
              style={{ color: 'var(--color-neutral-500)' }}
              onMouseOver={e => e.currentTarget.style.background = 'var(--color-neutral-100)'}
              onMouseOut={e => e.currentTarget.style.background = 'transparent'}
            >
              <span>↩</span>
              <span className="truncate">Вийти</span>
            </button>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 p-4 sm:p-5 pb-6 overflow-auto">
          <div className="flex items-center justify-between mb-5">
            <h1 className="text-base font-semibold" style={{ color: 'var(--color-neutral-700)', fontFamily: 'var(--font-display)' }}>
              {filterShared ? 'Поділились зі мною' : filterModule ? MODULE_LABELS[filterModule] : 'Мої форми'}
              {filtered.length > 0 && (
                <span className="ml-2 text-sm font-normal" style={{ color: 'var(--color-neutral-400)' }}>{filtered.length}</span>
              )}
            </h1>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-1.5 text-sm text-white px-3 py-1.5 rounded-lg font-semibold transition-colors"
              style={{ background: 'var(--color-primary-600)', boxShadow: 'var(--shadow-card)' }}
              onMouseOver={e => e.currentTarget.style.background = 'var(--color-primary-700)'}
              onMouseOut={e => e.currentTarget.style.background = 'var(--color-primary-600)'}
            >
              <span className="text-lg leading-none">+</span>
              Нова форма
            </button>
          </div>

          {isLoading ? (
            <div className="text-center py-20 text-sm animate-pulse" style={{ color: 'var(--color-neutral-400)' }}>Завантаження…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20 rounded-2xl" style={{ border: '2px dashed var(--color-neutral-200)' }}>
              <p className="text-5xl mb-4">📋</p>
              <p className="font-medium mb-1" style={{ color: 'var(--color-neutral-600)' }}>
                {search.trim()
                  ? `Нічого не знайдено за «${search.trim()}»`
                  : filterShared ? 'Ніхто ще не поділився з вами формами'
                  : filterModule ? `Немає форм з галуззю «${MODULE_LABELS[filterModule]}»`
                  : 'У вас ще немає форм'}
              </p>
              <p className="text-sm" style={{ color: 'var(--color-neutral-400)' }}>
                {search.trim() ? 'Спробуйте іншу назву'
                  : filterShared ? 'Коли хтось надасть вам доступ — форма з\'явиться тут'
                  : 'Натисніть «Нова форма» щоб створити першу'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {filtered.map(form => (
                <FormCard
                  key={form.id}
                  form={form}
                  onClick={() => navigate(`/forms/${form.id}`)}
                  onDelete={() => deleteMutation.mutate(form.id)}
                  onDuplicate={() => duplicateMutation.mutate(form.id)}
                  onShare={() => setShareFormId(form.id)}
                  onRename={() => { setRenameForm(form); setRenameName(form.name) }}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {renameForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h2 className="font-semibold text-neutral-900">Перейменувати</h2>
              <button onClick={() => setRenameForm(null)} className="text-neutral-400 hover:text-neutral-700 text-lg leading-none">✕</button>
            </div>
            <div className="px-5 py-4">
              <input
                className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary/30"
                value={renameName}
                onChange={e => setRenameName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && renameName.trim()) renameMutation.mutate({ id: renameForm.id, name: renameName }) }}
                autoFocus
              />
            </div>
            <div className="px-5 py-4 border-t border-neutral-100 flex gap-2 justify-end">
              <button onClick={() => setRenameForm(null)} className="px-4 py-2 text-sm text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100">
                Скасувати
              </button>
              <button
                onClick={() => renameMutation.mutate({ id: renameForm.id, name: renameName })}
                disabled={!renameName.trim() || renameMutation.isPending}
                className="px-4 py-2 text-sm bg-agro-primary text-white rounded-lg hover:bg-agro-primary/90 disabled:opacity-50 font-medium"
              >
                {renameMutation.isPending ? 'Збереження…' : 'Зберегти'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <CreateFormModal
          onClose={() => setShowCreate(false)}
          onCreate={(form) => {
            setShowCreate(false)
            navigate(`/forms/${form.id}`)
          }}
        />
      )}

      {shareFormId && shareForm && (
        <ShareModal
          formId={shareFormId}
          formName={shareForm.name}
          onClose={() => setShareFormId(null)}
        />
      )}
    </div>
  )
}
