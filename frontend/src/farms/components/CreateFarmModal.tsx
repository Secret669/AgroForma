import { useState } from 'react'
import { farmsApi } from '../api'

interface Props {
  orgId: string
  onClose: () => void
  onCreated: () => void
}

export function CreateFarmModal({ orgId, onClose, onCreated }: Props) {
  const [name, setName] = useState('')
  const [region, setRegion] = useState('')
  const [orgForm, setOrgForm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    setError(null)
    try {
      await farmsApi.create(orgId, { name: name.trim(), region: region || undefined, org_form: orgForm || undefined })
      onCreated()
    } catch {
      setError('Не вдалося створити господарство. Спробуйте ще раз.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
        <h2 className="text-xl font-semibold mb-4">Нове господарство</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">
              Назва <span className="text-red-500">*</span>
            </label>
            <input
              className="w-full border border-neutral-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ФГ Зоря"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Регіон</label>
            <input
              className="w-full border border-neutral-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="Вінницька область"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Організаційна форма</label>
            <select
              className="w-full border border-neutral-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
              value={orgForm}
              onChange={(e) => setOrgForm(e.target.value)}
            >
              <option value="">— оберіть —</option>
              <option value="ФГ">ФГ (Фермерське господарство)</option>
              <option value="ТОВ">ТОВ</option>
              <option value="ПрАТ">ПрАТ</option>
              <option value="ПАТ">ПАТ</option>
              <option value="СФГ">СФГ</option>
              <option value="ОСББ">ОСББ</option>
              <option value="Інше">Інше</option>
            </select>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-neutral-600 hover:text-neutral-900">
              Скасувати
            </button>
            <button
              type="submit"
              disabled={loading || !name.trim()}
              className="bg-agro-primary text-white px-4 py-2 rounded-md text-sm hover:bg-agro-primary/90 disabled:opacity-50"
            >
              {loading ? 'Збереження...' : 'Створити'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
