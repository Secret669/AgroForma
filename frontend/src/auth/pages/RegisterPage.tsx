import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiClient } from '@/api/client'

const registerSchema = z.object({
  email: z.string().email('Невірний формат email'),
  full_name: z.string().min(2, "Ім'я має бути не менше 2 символів"),
  password: z
    .string()
    .min(12, 'Мінімум 12 символів')
    .regex(/[A-Z]/, 'Потрібна велика літера')
    .regex(/\d/, 'Потрібна цифра')
    .regex(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/, 'Потрібен спеціальний символ'),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Паролі не співпадають',
  path: ['confirmPassword'],
})

type RegisterForm = z.infer<typeof registerSchema>

export function RegisterPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (data: RegisterForm) => {
    setServerError(null)
    try {
      await apiClient.post('/api/v1/auth/register', {
        email: data.email,
        password: data.password,
        full_name: data.full_name,
      })
      setSuccess(true)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
      setServerError(msg ?? t('errors.serverError'))
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-5xl mb-4">✉️</div>
          <h2 className="text-h2 font-bold text-neutral-800 mb-3">{t('auth.checkEmail')}</h2>
          <p className="text-neutral-600">
            Ми надіслали лист для підтвердження на вашу адресу. Перейдіть за посиланням у листі.
          </p>
          <Link to="/login" className="mt-6 inline-block text-agro-primary hover:underline">
            {t('auth.login')} →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex">
      <div className="hidden md:flex w-1/2 bg-agro-primary flex-col justify-center px-16 text-white">
        <h1 className="text-4xl font-bold mb-4">АгроФорма 2.0</h1>
        <p className="text-xl opacity-90">
          Маржинальний дохід ваших полів.<br />
          Точно. Стандартно. Приватно.
        </p>
      </div>

      <div className="flex-1 flex items-center justify-center px-8">
        <div className="w-full max-w-md">
          <h2 className="text-h2 font-bold text-neutral-800 mb-8">{t('auth.register')}</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">{t('auth.fullName')}</label>
              <input {...register('full_name')} className="w-full border border-neutral-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary" />
              {errors.full_name && <p className="mt-1 text-sm text-red-600">{errors.full_name.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">{t('auth.email')}</label>
              <input {...register('email')} type="email" className="w-full border border-neutral-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary" />
              {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">{t('auth.password')}</label>
              <input {...register('password')} type="password" className="w-full border border-neutral-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary" />
              {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">{t('auth.confirmPassword')}</label>
              <input {...register('confirmPassword')} type="password" className="w-full border border-neutral-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-agro-primary" />
              {errors.confirmPassword && <p className="mt-1 text-sm text-red-600">{errors.confirmPassword.message}</p>}
            </div>

            {serverError && (
              <div className="bg-red-50 border border-red-200 rounded-md px-4 py-3 text-sm text-red-700">{serverError}</div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-agro-primary text-white py-2.5 rounded-md font-medium hover:bg-agro-primary-600 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? t('common.loading') : t('auth.register')}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-neutral-600">
            Вже маєте акаунт?{' '}
            <Link to="/login" className="text-agro-primary font-medium hover:underline">
              {t('auth.login')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
