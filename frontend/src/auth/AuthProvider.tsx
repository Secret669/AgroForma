import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiClient } from '@/api/client'

interface User {
  id: string
  email: string
  full_name: string
  totp_enabled: boolean
  is_platform_admin: boolean
}

interface AuthContextValue {
  user: User | null
  accessToken: string | null
  login: (email: string, password: string, totpCode?: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  isLoading: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(localStorage.getItem('access_token'))
  const [isLoading, setIsLoading] = useState(true)

  const fetchMe = useCallback(async (token: string) => {
    const res = await apiClient.get<User>('/api/v1/users/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
    setUser(res.data)
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (token) {
      fetchMe(token)
        .catch(() => {
          setUser(null)
          setAccessToken(null)
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
        })
        .finally(() => setIsLoading(false))
    } else {
      setIsLoading(false)
    }
  }, [fetchMe])

  useEffect(() => {
    const handler = () => {
      setUser(null)
      setAccessToken(null)
    }
    window.addEventListener('auth:session-expired', handler)
    return () => window.removeEventListener('auth:session-expired', handler)
  }, [])

  const login = useCallback(async (email: string, password: string, totpCode?: string) => {
    const res = await apiClient.post<{ access_token: string; refresh_token: string; user_id: string }>(
      '/api/v1/auth/login',
      { email, password, totp_code: totpCode ?? null },
    )
    localStorage.setItem('access_token', res.data.access_token)
    localStorage.setItem('refresh_token', res.data.refresh_token)
    setAccessToken(res.data.access_token)
    await fetchMe(res.data.access_token)
  }, [fetchMe])

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('refresh_token')
    if (refreshToken) {
      try {
        await apiClient.post('/api/v1/auth/logout', { refresh_token: refreshToken })
      } catch { /* ignore */ }
    }
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    setUser(null)
    setAccessToken(null)
  }, [])

  const refresh = useCallback(async () => {
    const refreshToken = localStorage.getItem('refresh_token')
    if (!refreshToken) return
    const res = await apiClient.post<{ access_token: string; refresh_token: string }>(
      '/api/v1/auth/refresh',
      { refresh_token: refreshToken },
    )
    localStorage.setItem('access_token', res.data.access_token)
    localStorage.setItem('refresh_token', res.data.refresh_token)
    setAccessToken(res.data.access_token)
  }, [])

  const value = useMemo(
    () => ({ user, accessToken, login, logout, refresh, isLoading }),
    [user, accessToken, login, logout, refresh, isLoading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
