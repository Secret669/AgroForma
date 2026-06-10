import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { PasswordInput } from '@/auth/components/PasswordInput'

const schema = z
  .object({
    password: z
      .string()
      .min(12, 'Мінімум 12 символів')
      .regex(/[A-Z]/, 'Потрібна велика літера')
      .regex(/[0-9]/, 'Потрібна цифра')
      .regex(/[^A-Za-z0-9]/, 'Потрібен спеціальний символ'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    path: ['confirm'],
    message: 'Паролі не співпадають',
  })

type FormData = z.infer<typeof schema>

export function ResetPasswordPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [done, setDone] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center px-8">
        <div className="w-full max-w-md text-center">
          <p className="text-neutral-600 mb-4">
            Недійсне або відсутнє посилання. Запросіть скидання пароля знову.
          </p>
          <Link to="/forgot-password" className="text-agro-primary hover:underline">
            {t('auth.forgotPassword')}
          </Link>
        </div>
      </div>
    )
  }

  const onSubmit = async (data: FormData) => {
    setServerError(null)
    try {
      await axios.post('/api/v1/auth/password-set', {
        token,
        new_password: data.password,
      })
      setDone(true)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
      if (msg === 'Token expired') {
        setServerError('Посилання вже не дійсне. Запросіть скидання пароля знову.')
      } else if (msg === 'Invalid or used token') {
        setServerError('Посилання вже використане. Запросіть скидання пароля знову.')
      } else {
        setServerError(msg ?? t('errors.serverError'))
      }
    }
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center px-8">
        <div className="w-full max-w-md text-center">
          <div className="text-5xl mb-4">✅</div>
          <h2 className="text-2xl font-bold text-neutral-800 mb-3">Пароль змінено!</h2>
          <p className="text-neutral-600 mb-6">Тепер можете увійти з новим паролем.</p>
          <Link
            to="/login"
            className="bg-agro-primary text-white px-6 py-2.5 rounded-md font-medium hover:bg-agro-primary-600 transition-colors inline-block"
          >
            {t('auth.login')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-8">
      <div className="w-full max-w-md">
        <h2 className="text-2xl font-bold text-neutral-800 mb-6">{t('auth.resetPassword')}</h2>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-neutral-700 mb-1">
              Новий пароль
            </label>
            <PasswordInput id="password" {...register('password')} autoComplete="new-password" />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="confirm" className="block text-sm font-medium text-neutral-700 mb-1">
              {t('auth.confirmPassword')}
            </label>
            <PasswordInput id="confirm" {...register('confirm')} autoComplete="new-password" />
            {errors.confirm && (
              <p className="mt-1 text-sm text-red-600">{errors.confirm.message}</p>
            )}
          </div>

          {serverError && (
            <div className="bg-red-50 border border-red-200 rounded-md px-4 py-3 text-sm text-red-700">
              {serverError}
              {(serverError.includes('дійсне') || serverError.includes('використане')) && (
                <span>
                  {' '}
                  <Link to="/forgot-password" className="underline">
                    Запросити знову
                  </Link>
                </span>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-agro-primary text-white py-2.5 rounded-md font-medium hover:bg-agro-primary-600 disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? t('common.loading') : t('auth.resetPassword')}
          </button>
        </form>
      </div>
    </div>
  )
}
