import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api, ApiError, clearToken, getToken, setToken, UNAUTHORIZED_EVENT } from '../lib/api-client'
import { queryKeys } from '../lib/query-keys'
import type { LoginInput, RegisterInput, User } from '../types/auth'

export function useCurrentUser() {
  return useQuery<User | null>({
    queryKey: queryKeys.auth,
    queryFn: async () => {
      if (!getToken()) return null

      try {
        return (await api.auth.me()).user
      } catch (error) {
        // 只在 401（会话失效）时清除 token；
        // 网络错误或 5xx 保留 token，避免瞬时故障导致静默登出
        if (error instanceof ApiError && error.status === 401) {
          clearToken()
        }
        return null
      }
    },
    staleTime: 30_000,
    retry: false,
  })
}

/**
 * 监听 api-client 广播的会话失效事件，清空用户缓存。
 * 这样 401 发生时 ProtectedRoute 会自动跳转到登录页。
 */
export function useUnauthorizedRedirect() {
  const queryClient = useQueryClient()

  useEffect(() => {
    const handler = () => {
      queryClient.setQueryData(queryKeys.auth, null)
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth',
      })
    }

    window.addEventListener(UNAUTHORIZED_EVENT, handler)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handler)
  }, [queryClient])
}

export function useLogin() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: (input: LoginInput) => api.auth.login(input),
    onSuccess: (data) => {
      setToken(data.token)
      queryClient.setQueryData(queryKeys.auth, data.user)
      navigate('/', { replace: true })
    },
  })
}

export function useRegister() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: (input: RegisterInput) => api.auth.register(input),
    onSuccess: (data) => {
      setToken(data.token)
      queryClient.setQueryData(queryKeys.auth, data.user)
      navigate('/', { replace: true })
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: async () => {
      try {
        await api.auth.logout()
      } catch {
        // 忽略失败：本地状态无论如何都要清干净
      }
    },
    onSettled: () => {
      clearToken()
      queryClient.setQueryData(queryKeys.auth, null)
      queryClient.clear()
      navigate('/login', { replace: true })
    },
  })
}
