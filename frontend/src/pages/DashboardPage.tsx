import { useTranslation } from 'react-i18next'
import { useAuth } from '@/auth/useAuth'

export function DashboardPage() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-agro-primary text-white px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">АгроФорма 2.0</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm opacity-90">{user?.full_name}</span>
          <button
            onClick={() => logout()}
            className="text-sm bg-white/20 hover:bg-white/30 px-3 py-1 rounded"
          >
            {t('auth.logout')}
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <h2 className="text-h2 text-neutral-800 mb-6">
          Ласкаво просимо, {user?.full_name}!
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(['crop', 'dairy', 'bulls', 'swine', 'poultry', 'bees'] as const).map((module) => (
            <div
              key={module}
              className="bg-white rounded-lg border border-neutral-200 p-6 hover:border-agro-primary hover:shadow-md transition-all cursor-pointer"
            >
              <h3 className="text-h4 text-agro-primary font-medium mb-2">
                {t(`nav.modules.${module}`)}
              </h3>
              <p className="text-caption text-neutral-500">Розрахунок маржинального доходу</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
