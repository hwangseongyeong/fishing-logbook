import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { authStore, setUnauthorizedHandler, type StoredAuth } from '../api/client'

interface AuthContextValue {
  auth: StoredAuth | null
  login: (auth: StoredAuth) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => authStore.get())
  const queryClient = useQueryClient()

  const login = useCallback((next: StoredAuth) => {
    authStore.set(next)
    setAuth(next)
  }, [])

  const logout = useCallback(() => {
    authStore.clear()
    setAuth(null)
    queryClient.clear()
  }, [queryClient])

  // 토큰 만료(24h) 등으로 401 이 오면 자동 로그아웃
  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const value = useMemo(() => ({ auth, login, logout }), [auth, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
