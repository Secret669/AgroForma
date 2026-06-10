import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'

const schema = z.object({
  email: z.string().email('Невірний формат email'),
})

type FormData = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [sent, setSent] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (data: FormData) => {
    setServerError(null)
    try {
      await axios.post('/api/v1/auth/password-reset', { email: data.email })
      setSent(true)
    } catch {
      setServerError(t('errors.serverError'))
    }
  }

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center px-8">
        <div className="w-full max-w-md text-center">
          <div className="text-5xl mb-4">📧</div>
          <h2 className="text-2xl font-bold text-neutral-800 mb-3">{t('auth.checkEmail')}</h2>
          <p className="text-neutral-600 mb-6">
            Посилання для скидання пароля надіслане. Перевірте пошту (та папку «Спам»).
          </p>
          <Link to="/login" className="text-agro-primary hover:underline text-sm">
            ← {t('auth.login')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-8">
      <div className="w-full max-w-md">
        <h2 className="text-2xl font-bold text-neutral-800 mb-2">{t('auth.forgotPassword')}</h2>
        <p className="text-neutral-600 mb-6 text-sm">
          Введіть email — надішлемо посилання для скидання пароля.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-neutral-700 mb-1">
              {t('auth.email')}
            </label>
            <input
              id="email"
              {...register('email')}
              type="email"
              autoComplete="email"
              className="w-full border border-neutral-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary focus:border-transparent"
            />
            {errors.email && (
              <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
            )}
          </div>

          {serverError && (
            <div className="bg-red-50 border border-red-200 rounded-md px-4 py-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-agro-primary text-white py-2.5 rounded-md font-medium hover:bg-agro-primary-600 disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? t('common.loading') : 'Надіслати посилання'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link to="/login" className="text-sm text-neutral-600 hover:text-agro-primary">
            ← {t('auth.login')}
          </Link>
        </div>
      </div>
    </div>
  )
}
