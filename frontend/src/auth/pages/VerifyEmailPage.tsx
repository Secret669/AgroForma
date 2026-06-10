import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { apiClient } from '@/api/client'

type State = 'loading' | 'success' | 'error'

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const [state, setState] = useState<State>('loading')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const token = params.get('token')
    if (!token) {
      setState('error')
      setErrorMsg('Посилання недійсне або пошкоджене.')
      return
    }
    apiClient.post('/api/v1/auth/verify-email', { token })
      .then(() => setState('success'))
      .catch((err) => {
        setState('error')
        setErrorMsg(err?.response?.data?.detail ?? 'Не вдалося підтвердити email. Можливо, посилання вже використано або термін дії вийшов.')
      })
  }, [params])

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50">
      <div className="bg-white rounded-2xl shadow-md p-10 max-w-md w-full text-center space-y-4">
        {state === 'loading' && (
          <>
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-agro-primary mx-auto" />
            <p className="text-neutral-600">Підтвердження…</p>
          </>
        )}

        {state === 'success' && (
          <>
            <div className="text-5xl">✅</div>
            <h1 className="text-xl font-bold text-neutral-800">Email підтверджено!</h1>
            <p className="text-neutral-500">Тепер ви можете увійти до свого облікового запису.</p>
            <Link
              to="/login"
              className="inline-block mt-4 bg-agro-primary text-white px-6 py-2.5 rounded-lg font-medium hover:bg-agro-primary-600 transition-colors"
            >
              Увійти
            </Link>
          </>
        )}

        {state === 'error' && (
          <>
            <div className="text-5xl">❌</div>
            <h1 className="text-xl font-bold text-neutral-800">Помилка підтвердження</h1>
            <p className="text-neutral-500 text-sm">{errorMsg}</p>
            <Link to="/login" className="text-agro-primary hover:underline text-sm">
              Повернутися до входу
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
