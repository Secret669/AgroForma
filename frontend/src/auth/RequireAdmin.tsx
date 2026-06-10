import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthProvider'

export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-agro-primary animate-pulse text-lg">Завантаження...</div>
      </div>
    )
  }

  if (!user || !user.is_platform_admin) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
