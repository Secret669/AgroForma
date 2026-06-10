import { useState } from 'react'
import { farmYearsApi, type FarmYear } from '@/farm-years/api'

interface Props {
  farmId: string
  existingYears: number[]
  onClose: () => void
  onCreated: (fy: FarmYear) => void
}

export function CreateFarmYearModal({ farmId, existingYears, onClose, onCreated }: Props) {
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const yearTaken = existingYears.includes(year)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (yearTaken) return
    setLoading(true)
    setError(null)
    try {
      const fy = await farmYearsApi.create(farmId, year)
      onCreated(fy)
    } catch {
      setError('Не вдалося створити рік. Можливо, такий рік вже існує.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-sm shadow-xl">
        <h2 className="text-xl font-semibold mb-4">Новий рік</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">
              Рік <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min={2000}
              max={2100}
              className="w-full border border-neutral-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            />
            {yearTaken && (
              <p className="text-xs text-red-600 mt-1">Рік {year} вже існує</p>
            )}
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-neutral-600 hover:text-neutral-900">
              Скасувати
            </button>
            <button
              type="submit"
              disabled={loading || yearTaken}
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
