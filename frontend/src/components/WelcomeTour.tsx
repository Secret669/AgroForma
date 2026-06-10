import { useState, useEffect } from 'react'

const TOUR_KEY = 'agro_welcome_tour_v2_seen'

const STEPS = [
  {
    title: 'Ласкаво просимо до АгроФорми',
    body: 'Нова версія платформи підтримує повний цикл: від створення господарства до фіналізованого звіту з усіма галузями.',
    icon: '🌾',
  },
  {
    title: 'Господарства у сайдбарі',
    body: 'У лівому меню — розділ «Господарства». Натисніть на назву організації, щоб бачити всі ферми та роки.',
    icon: '🏛️',
  },
  {
    title: 'Робочий простір (Workspace)',
    body: 'Кожен рік — це workspace з вкладками: Загальна інформація, галузеві вкладки (рослинництво, тваринництво, бджільництво) і підсумковий маржинальний дохід.',
    icon: '📊',
  },
  {
    title: 'Автозбереження і перехресна валідація',
    body: 'Дані зберігаються автоматично через 1 секунду після зміни. Система одразу перевіряє узгодженість між галузями і показує попередження.',
    icon: '✅',
  },
  {
    title: 'Експорт PDF і Excel',
    body: 'Після заповнення натисніть «PDF» або «Excel» у шапці workspace — документ буде містити всі активні галузі та зведений маржинальний дохід.',
    icon: '📄',
  },
]

export function WelcomeTour() {
  const [visible, setVisible] = useState(false)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const seen = localStorage.getItem(TOUR_KEY)
    if (!seen) setVisible(true)
  }, [])

  const close = () => {
    localStorage.setItem(TOUR_KEY, '1')
    setVisible(false)
  }

  if (!visible) return null

  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Progress bar */}
        <div className="h-1 bg-neutral-100">
          <div
            className="h-1 bg-agro-primary transition-all duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        <div className="p-8">
          <div className="text-4xl mb-4 text-center">{current.icon}</div>
          <h2 className="text-xl font-semibold text-neutral-900 text-center mb-3">
            {current.title}
          </h2>
          <p className="text-neutral-600 text-center text-sm leading-relaxed">
            {current.body}
          </p>
        </div>

        <div className="px-8 pb-6 flex items-center justify-between">
          <div className="flex gap-1.5">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 w-6 rounded-full transition-colors ${
                  i === step ? 'bg-agro-primary' : 'bg-neutral-200'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              className="text-sm text-neutral-400 hover:text-neutral-600"
              onClick={close}
            >
              Пропустити
            </button>
            {isLast ? (
              <button
                className="bg-agro-primary text-white px-5 py-2 rounded-lg text-sm hover:bg-agro-primary/90"
                onClick={close}
              >
                Почати роботу
              </button>
            ) : (
              <button
                className="bg-agro-primary text-white px-5 py-2 rounded-lg text-sm hover:bg-agro-primary/90"
                onClick={() => setStep((s) => s + 1)}
              >
                Далі →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
