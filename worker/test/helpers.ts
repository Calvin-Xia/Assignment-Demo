import { SELF } from 'cloudflare:test'

export const BASE = 'https://example.com'

export interface ApiResponse<T = any> {
  status: number
  body: T
  headers: Headers
}

/**
 * Thin wrapper over SELF.fetch that always parses JSON and never throws on
 * non-2xx, so tests can assert on status codes directly.
 */
export async function call<T = any>(
  path: string,
  init: RequestInit & { token?: string | null } = {}
): Promise<ApiResponse<T>> {
  const { token, headers, ...rest } = init

  const response = await SELF.fetch(`${BASE}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers as Record<string, string> | undefined),
    },
  })

  const text = await response.text()
  let body: any = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = text
    }
  }

  return { status: response.status, body: body as T, headers: response.headers }
}

export function post<T = any>(path: string, body?: unknown, token?: string | null) {
  return call<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body), token })
}

export function get<T = any>(path: string, token?: string | null) {
  return call<T>(path, { method: 'GET', token })
}

export function put<T = any>(path: string, body?: unknown, token?: string | null) {
  return call<T>(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body), token })
}

export function del<T = any>(path: string, token?: string | null) {
  return call<T>(path, { method: 'DELETE', token })
}

/**
 * Posts multipart form data. Content-Type is deliberately left unset so fetch
 * generates the multipart boundary.
 */
export async function upload<T = any>(
  path: string,
  form: FormData,
  token?: string | null
): Promise<ApiResponse<T>> {
  const response = await SELF.fetch(`${BASE}${path}`, {
    method: 'POST',
    body: form,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })

  const text = await response.text()
  let body: any = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = text
    }
  }

  return { status: response.status, body: body as T, headers: response.headers }
}

export async function download(
  path: string,
  token?: string | null
): Promise<Response> {
  return SELF.fetch(`${BASE}${path}`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
}

let userCounter = 0

export interface TestUser {
  token: string
  user: { id: string; username: string; nickname: string }
}

/** Registers a unique user and returns its token. */
export async function registerUser(overrides: Partial<{ username: string; password: string; nickname: string }> = {}): Promise<TestUser> {
  userCounter += 1
  const username = overrides.username ?? `user_${Date.now().toString(36)}_${userCounter}`
  const res = await post<{ token: string; user: TestUser['user'] }>('/api/auth/register', {
    username,
    password: overrides.password ?? 'password123',
    nickname: overrides.nickname ?? `用户${userCounter}`,
  })

  if (res.status !== 201) {
    throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`)
  }

  return { token: res.body.token, user: res.body.user }
}

/** Creates a workspace owned by `token` and returns its id + invite code. */
export async function createWorkspace(token: string, name = '测试工作空间') {
  const res = await post<{ id: string; name: string; inviteCode: string; role: string }>(
    '/api/workspaces',
    { name },
    token
  )
  if (res.status !== 201) {
    throw new Error(`createWorkspace failed: ${res.status} ${JSON.stringify(res.body)}`)
  }
  return res.body
}
