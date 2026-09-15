import { createContext, useContext, type ReactNode } from 'react'
import { useCurrentUser, useUnauthorizedRedirect } from '../hooks/use-auth'
import type { User } from '../types/auth'

interface AuthContextType {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  // 会话过期（401）时清空缓存，ProtectedRoute 随即跳回登录页
  useUnauthorizedRedirect()

  const { data: user, isLoading } = useCurrentUser()

  const value: AuthContextType = {
    user: user ?? null,
    isLoading,
    isAuthenticated: !!user,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
