import { useAuth } from '@/auth/useAuth'
import { useNavigate, Link } from 'react-router-dom'

export function TopNavBar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-40 bg-agro-secondary text-white px-4 py-3 flex items-center justify-between shadow-md">
      <Link to="/dashboard" className="font-bold text-lg tracking-tight select-none">
        АгроФорма
      </Link>
      <div className="flex items-center gap-3">
        <span className="text-sm text-white/75 hidden sm:block truncate max-w-[200px]">
          {user?.full_name || user?.email}
        </span>
        <button
          onClick={handleLogout}
          className="text-xs bg-white/10 hover:bg-white/20 active:bg-white/30 px-3 py-1.5 rounded-md transition-colors"
        >
          Вийти
        </button>
      </div>
    </header>
  )
}
