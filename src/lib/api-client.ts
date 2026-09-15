import type {
  Assignment,
  Comment,
  Resource,
  Task,
  TaskCounts,
  Workspace,
  WorkspaceMember,
} from '@/types/api'

declare global {
  interface Window {
    /** 由桌面外壳（Electron preload）在运行时注入的 API 地址 */
    __API_BASE_URL__?: string
  }
}

/**
 * 解析 API 根地址，优先级：
 *   1. 运行时注入的 `window.__API_BASE_URL__`（Electron 外壳，无需重新构建即可切换环境）
 *   2. 构建期注入的 `VITE_API_URL`
 *   3. 空字符串 → 走同源（配合 Vite 的 /api 代理或 Pages 上的同域部署）
 */
export function resolveApiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.__API_BASE_URL__) {
    return window.__API_BASE_URL__.replace(/\/+$/, '')
  }
  return import.meta.env.VITE_API_URL || ''
}

const TOKEN_KEY = 'auth_token'

/** 会话失效时广播，由 AuthProvider 监听并跳转登录页 */
export const UNAUTHORIZED_EVENT = 'auth:unauthorized'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

interface RequestOptions {
  method?: string
  body?: unknown
  /** 直接发送的原始 body（如 FormData），此时不设置 Content-Type */
  rawBody?: BodyInit
}

async function parseError(response: Response): Promise<ApiError> {
  const fallback = `请求失败 (${response.status})`
  try {
    const data = await response.json()
    return new ApiError(response.status, data?.error || fallback)
  } catch {
    return new ApiError(response.status, fallback)
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, rawBody } = options
  const token = getToken()

  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`

  let payload: BodyInit | undefined = rawBody
  if (rawBody === undefined && body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  const response = await fetch(`${resolveApiBaseUrl()}${path}`, { method, headers, body: payload })

  if (!response.ok) {
    const error = await parseError(response)

    // 仅在会话确实失效时清除 token，避免网络抖动导致静默登出
    if (response.status === 401 && !path.startsWith('/api/auth/login')) {
      clearToken()
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT))
    }

    throw error
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export interface AuthResponse {
  user: { id: string; username: string; nickname: string }
  token: string
}

export interface CreateAssignmentInput {
  title: string
  description?: string | null
  courseName?: string | null
  deadline?: number | null
}

export interface UpdateAssignmentInput {
  title?: string
  description?: string | null
  courseName?: string | null
  deadline?: number | null
  isArchived?: boolean
}

export interface CreateTaskInput {
  title: string
  description?: string | null
  status?: string
  assigneeId?: string | null
  dueAt?: number | null
}

export interface UpdateTaskInput {
  title?: string
  description?: string | null
  status?: string
  assigneeId?: string | null
  dueAt?: number | null
  order?: number
}

export const api = {
  auth: {
    register: (body: { username: string; password: string; nickname: string }) =>
      apiRequest<AuthResponse>('/api/auth/register', { method: 'POST', body }),

    login: (body: { username: string; password: string }) =>
      apiRequest<AuthResponse>('/api/auth/login', { method: 'POST', body }),

    logout: () => apiRequest<{ success: boolean }>('/api/auth/logout', { method: 'POST', body: {} }),

    me: () => apiRequest<{ user: AuthResponse['user'] }>('/api/auth/me'),
  },

  workspaces: {
    list: () => apiRequest<{ workspaces: Workspace[] }>('/api/workspaces'),

    create: (name: string) =>
      apiRequest<Workspace>('/api/workspaces', { method: 'POST', body: { name } }),

    join: (inviteCode: string) =>
      apiRequest<Workspace>('/api/workspaces/join', { method: 'POST', body: { inviteCode } }),

    get: (id: string) => apiRequest<Workspace>(`/api/workspaces/${id}`),

    members: (id: string) =>
      apiRequest<{ members: WorkspaceMember[] }>(`/api/workspaces/${id}/members`),

    regenerateInvite: (id: string) =>
      apiRequest<{ inviteCode: string }>(`/api/workspaces/${id}/invite/regenerate`, {
        method: 'POST',
        body: {},
      }),

    removeMember: (workspaceId: string, memberId: string) =>
      apiRequest<{ success: boolean }>(`/api/workspaces/${workspaceId}/members/${memberId}`, {
        method: 'DELETE',
      }),

    remove: (id: string) =>
      apiRequest<{ success: boolean }>(`/api/workspaces/${id}`, { method: 'DELETE' }),
  },

  assignments: {
    list: (workspaceId: string, archived?: boolean) => {
      const query = archived === undefined ? '' : `?archived=${archived ? 1 : 0}`
      return apiRequest<{ assignments: Assignment[] }>(
        `/api/workspaces/${workspaceId}/assignments${query}`,
      )
    },

    create: (workspaceId: string, body: CreateAssignmentInput) =>
      apiRequest<Assignment>(`/api/workspaces/${workspaceId}/assignments`, {
        method: 'POST',
        body,
      }),

    get: (id: string) => apiRequest<Assignment>(`/api/assignments/${id}`),

    update: (id: string, body: UpdateAssignmentInput) =>
      apiRequest<Assignment>(`/api/assignments/${id}`, { method: 'PUT', body }),

    remove: (id: string) =>
      apiRequest<{ success: boolean }>(`/api/assignments/${id}`, { method: 'DELETE' }),
  },

  tasks: {
    list: (assignmentId: string) =>
      apiRequest<{ tasks: Task[] }>(`/api/assignments/${assignmentId}/tasks`),

    create: (assignmentId: string, body: CreateTaskInput) =>
      apiRequest<Task>(`/api/assignments/${assignmentId}/tasks`, { method: 'POST', body }),

    update: (id: string, body: UpdateTaskInput) =>
      apiRequest<Task>(`/api/tasks/${id}`, { method: 'PUT', body }),

    reorder: (id: string, newOrder: number, status?: string) =>
      apiRequest<Task>(`/api/tasks/${id}/reorder`, {
        method: 'PUT',
        body: status === undefined ? { newOrder } : { newOrder, status },
      }),

    remove: (id: string) =>
      apiRequest<{ success: boolean }>(`/api/tasks/${id}`, { method: 'DELETE' }),
  },

  comments: {
    list: (taskId: string) =>
      apiRequest<{ comments: Comment[] }>(`/api/tasks/${taskId}/comments`),

    create: (taskId: string, content: string) =>
      apiRequest<Comment>(`/api/tasks/${taskId}/comments`, { method: 'POST', body: { content } }),

    remove: (id: string) =>
      apiRequest<{ success: boolean }>(`/api/comments/${id}`, { method: 'DELETE' }),
  },

  resources: {
    list: (taskId: string) =>
      apiRequest<{ resources: Resource[] }>(`/api/tasks/${taskId}/resources`),

    createLink: (taskId: string, name: string, url: string) =>
      apiRequest<Resource>(`/api/tasks/${taskId}/resources`, {
        method: 'POST',
        body: { name, url },
      }),

    upload: (taskId: string, file: File) => {
      const form = new FormData()
      form.set('file', file)
      return apiRequest<Resource>(`/api/tasks/${taskId}/resources`, {
        method: 'POST',
        rawBody: form,
      })
    },

    remove: (id: string) =>
      apiRequest<{ success: boolean }>(`/api/resources/${id}`, { method: 'DELETE' }),

    /** 下载需要在 header 中带 token，因此走 blob 而不是直接开链接 */
    async download(resource: Resource): Promise<void> {
      const token = getToken()
      const response = await fetch(`${resolveApiBaseUrl()}/api/resources/${resource.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })

      if (!response.ok) throw await parseError(response)

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = resource.name
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    },
  },
}

/** 供 react-query key 使用的空 taskCounts，避免重复字面量 */
export const EMPTY_TASK_COUNTS: TaskCounts = {
  total: 0,
  todo: 0,
  in_progress: 0,
  review: 0,
  done: 0,
}
