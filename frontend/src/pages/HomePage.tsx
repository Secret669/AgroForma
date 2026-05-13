import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'

export function HomePage() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading) {
      navigate(user ? '/dashboard' : '/login', { replace: true })
    }
  }, [user, isLoading, navigate])

  return (
    <div className="flex h-screen items-center justify-center bg-agro-primary-50">
      <div className="text-agro-primary animate-pulse text-xl font-semibold">АгроФорма 2.0</div>
    </div>
  )
}
