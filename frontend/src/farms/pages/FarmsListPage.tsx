import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { farmsApi, type Farm } from '../api'
import { farmYearsApi, type FarmYear } from '@/farm-years/api'
import { CreateFarmModal } from '../components/CreateFarmModal'
import { CreateFarmYearModal } from '../components/CreateFarmYearModal'
import { TopNavBar } from '@/components/TopNavBar'

function FarmAccordion({ farm }: { farm: Farm }) {
  const [open, setOpen] = useState(false)
  const [showYearModal, setShowYearModal] = useState(false)
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data: years = [] } = useQuery<FarmYear[]>({
    queryKey: ['farm-years', farm.id],
    queryFn: () => farmYearsApi.list(farm.id),
    enabled: open,
  })

  return (
    <div className="border border-neutral-200 rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-white hover:bg-neutral-50 transition-colors text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <div>
          <span className="font-medium text-neutral-900">{farm.name}</span>
          {farm.region && (
            <span className="ml-2 text-sm text-neutral-500">{farm.region}</span>
          )}
        </div>
        <span className="text-neutral-400">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="border-t border-neutral-200 bg-neutral-50 p-4 space-y-2">
          {years.length === 0 ? (
            <p className="text-sm text-neutral-500">Немає річних звітів</p>
          ) : (
            years.map((fy) => (
              <button
                key={fy.id}
                className="w-full flex items-center justify-between px-3 py-2 bg-white rounded border border-neutral-200 hover:border-agro-primary hover:shadow-sm transition-all text-left"
                onClick={() => navigate(`/farms/${farm.id}/years/${fy.id}`)}
              >
                <div className="flex items-center gap-3">
                  <span className="font-medium">{fy.year}</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      fy.status === 'final'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {fy.status === 'final' ? 'Фіналізовано' : 'Чернетка'}
                  </span>
                </div>
                <span className="text-sm text-agro-primary">Відкрити →</span>
              </button>
            ))
          )}
          <button
            className="mt-2 text-sm text-agro-primary hover:underline"
            onClick={() => setShowYearModal(true)}
          >
            + Додати рік
          </button>
        </div>
      )}

      {showYearModal && (
        <CreateFarmYearModal
          farmId={farm.id}
          existingYears={years.map((y) => y.year)}
          onClose={() => setShowYearModal(false)}
          onCreated={(fy) => {
            qc.invalidateQueries({ queryKey: ['farm-years', farm.id] })
            setShowYearModal(false)
            navigate(`/farms/${farm.id}/years/${fy.id}`)
          }}
        />
      )}
    </div>
  )
}

export function FarmsListPage() {
  const { orgId } = useParams<{ orgId: string }>()
  const [showCreateFarm, setShowCreateFarm] = useState(false)
  const qc = useQueryClient()

  const { data: farms = [], isLoading } = useQuery<Farm[]>({
    queryKey: ['farms', orgId],
    queryFn: () => farmsApi.list(orgId!),
    enabled: !!orgId,
  })

  if (!orgId) return null

  return (
    <>
      <TopNavBar />
      <div className="max-w-3xl mx-auto px-4 py-6 pb-24">
        <h1 className="text-xl font-semibold text-neutral-900 mb-4">Господарства</h1>

        {isLoading ? (
          <div className="text-center py-12 text-neutral-500">Завантаження...</div>
        ) : farms.length === 0 ? (
          <div className="text-center py-16 border-2 border-dashed border-neutral-200 rounded-xl">
            <p className="text-neutral-500 mb-2 text-sm">У вас ще немає господарств</p>
            <p className="text-neutral-400 text-xs">Натисніть «+» щоб додати перше</p>
          </div>
        ) : (
          <div className="space-y-3">
            {farms.map((farm) => (
              <FarmAccordion key={farm.id} farm={farm} />
            ))}
          </div>
        )}
      </div>

      {/* FAB — плаваюча кнопка створення */}
      <button
        className="fixed bottom-6 right-6 w-14 h-14 bg-agro-primary text-white rounded-full shadow-lg hover:bg-agro-primary/90 active:scale-95 transition-all flex items-center justify-center text-2xl z-30"
        onClick={() => setShowCreateFarm(true)}
        title="Додати господарство"
      >
        +
      </button>

      {showCreateFarm && (
        <CreateFarmModal
          orgId={orgId}
          onClose={() => setShowCreateFarm(false)}
          onCreated={() => {
            qc.invalidateQueries({ queryKey: ['farms', orgId] })
            setShowCreateFarm(false)
          }}
        />
      )}
    </>
  )
}
