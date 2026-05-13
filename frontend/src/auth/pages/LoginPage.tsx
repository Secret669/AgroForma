import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/auth/useAuth'

const loginSchema = z.object({
  email: z.string().email('Невірний формат email'),
  password: z.string().min(1, "Поле обов'язкове"),
  totpCode: z.string().optional(),
})

type LoginForm = z.infer<typeof loginSchema>

export function LoginPage() {
  const { t } = useTranslation()
  const { login } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [showTotp, setShowTotp] = useState(false)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginForm) => {
    setServerError(null)
    try {
      await login(data.email, data.password, data.totpCode)
      navigate('/dashboard', { replace: true })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
      if (msg === 'TOTP code required') {
        setShowTotp(true)
      } else {
        setServerError(msg ?? t('errors.serverError'))
      }
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <div className="hidden md:flex w-1/2 bg-agro-primary flex-col justify-center px-16 text-white">
        <h1 className="text-4xl font-bold mb-4">АгроФорма 2.0</h1>
        <p className="text-xl opacity-90 leading-relaxed">
          Маржинальний дохід ваших полів.<br />
          Точно. Стандартно. Приватно.
        </p>
      </div>

      {/* Form */}
      <div className="flex-1 flex items-center justify-center px-8">
        <div className="w-full max-w-md">
          <h2 className="text-h2 font-bold text-neutral-800 mb-8">{t('auth.login')}</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('auth.email')}
              </label>
              <input
                {...register('email')}
                type="email"
                autoComplete="email"
                className="w-full border border-neutral-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary focus:border-transparent"
              />
              {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('auth.password')}
              </label>
              <input
                {...register('password')}
                type="password"
                autoComplete="current-password"
                className="w-full border border-neutral-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary focus:border-transparent"
              />
              {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>}
            </div>

            {showTotp && (
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  {t('auth.twoFactor')}
                </label>
                <input
                  {...register('totpCode')}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  className="w-full border border-neutral-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary"
                />
              </div>
            )}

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
              {isSubmitting ? t('common.loading') : t('auth.login')}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between text-sm text-neutral-600">
            <Link to="/reset-password" className="hover:text-agro-primary">
              {t('auth.forgotPassword')}
            </Link>
            <Link to="/register" className="hover:text-agro-primary font-medium">
              {t('auth.register')} →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
