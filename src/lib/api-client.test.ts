import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  apiRequest,
  ApiError,
  clearToken,
  getToken,
  resolveApiBaseUrl,
  setToken,
  UNAUTHORIZED_EVENT,
} from './api-client'

const originalFetch = globalThis.fetch

function mockFetch(response: Partial<Response> & { jsonBody?: unknown; textBody?: string }) {
  const fn = vi.fn(async () => {
    const body = response.jsonBody !== undefined ? JSON.stringify(response.jsonBody) : undefined
    return {
      ok: response.ok ?? true,
      status: response.status ?? 200,
      json: async () => {
        if (response.jsonBody === undefined) throw new Error('no json')
        return response.jsonBody
      },
      text: async () => body ?? response.textBody ?? '',
    } as unknown as Response
  })
  globalThis.fetch = fn as unknown as typeof fetch
  return fn
}

describe('apiRequest', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('parses and returns the JSON body', async () => {
    mockFetch({ jsonBody: { ok: true } })
    await expect(apiRequest('/api/health')).resolves.toEqual({ ok: true })
  })

  it('attaches the bearer token when present', async () => {
    setToken('abc123')
    const fetchMock = mockFetch({ jsonBody: {} })

    await apiRequest('/api/auth/me')

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc123')
  })

  it('omits the Authorization header without a token', async () => {
    const fetchMock = mockFetch({ jsonBody: {} })

    await apiRequest('/api/health')

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined()
  })

  it('serialises a JSON body and sets Content-Type', async () => {
    const fetchMock = mockFetch({ jsonBody: {} })

    await apiRequest('/api/workspaces', { method: 'POST', body: { name: 'x' } })

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
    expect(init.body).toBe(JSON.stringify({ name: 'x' }))
  })

  it('sends raw bodies without a JSON Content-Type (multipart)', async () => {
    const fetchMock = mockFetch({ jsonBody: {} })
    const form = new FormData()

    await apiRequest('/api/tasks/t1/resources', { method: 'POST', rawBody: form })

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
    expect(init.body).toBe(form)
  })

  it('throws ApiError carrying the server message', async () => {
    mockFetch({ ok: false, status: 409, jsonBody: { error: '用户名已存在' } })

    await expect(apiRequest('/api/auth/register')).rejects.toThrowError('用户名已存在')

    try {
      await apiRequest('/api/auth/register')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      expect((error as ApiError).status).toBe(409)
    }
  })

  it('falls back to a generic message when the error body is not JSON', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('not json')
      },
    })) as unknown as typeof fetch

    try {
      await apiRequest('/api/boom')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      expect((error as ApiError).status).toBe(500)
      expect((error as ApiError).message).toContain('500')
    }
  })

  it('clears the token and broadcasts on 401', async () => {
    setToken('expired')
    mockFetch({ ok: false, status: 401, jsonBody: { error: 'Unauthorized' } })

    const listener = vi.fn()
    window.addEventListener(UNAUTHORIZED_EVENT, listener)

    await expect(apiRequest('/api/workspaces')).rejects.toThrow()

    expect(getToken()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(1)

    window.removeEventListener(UNAUTHORIZED_EVENT, listener)
  })

  it('does not clear the token when login itself returns 401', async () => {
    setToken('existing')
    mockFetch({ ok: false, status: 401, jsonBody: { error: '用户名或密码错误' } })

    await expect(apiRequest('/api/auth/login', { method: 'POST', body: {} })).rejects.toThrow()

    // 登录失败不应把已有会话踢掉
    expect(getToken()).toBe('existing')
  })

  it('keeps the token on a 5xx so transient failures do not log the user out', async () => {
    setToken('keep-me')
    mockFetch({ ok: false, status: 503, jsonBody: { error: 'unavailable' } })

    await expect(apiRequest('/api/workspaces')).rejects.toThrow()

    expect(getToken()).toBe('keep-me')
  })
})

describe('token helpers', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips a token', () => {
    expect(getToken()).toBeNull()
    setToken('t1')
    expect(getToken()).toBe('t1')
    clearToken()
    expect(getToken()).toBeNull()
  })
})

describe('resolveApiBaseUrl', () => {
  const original = window.__API_BASE_URL__

  afterEach(() => {
    if (original === undefined) delete window.__API_BASE_URL__
    else window.__API_BASE_URL__ = original
  })

  it('prefers the runtime-injected value (desktop shell)', () => {
    window.__API_BASE_URL__ = 'https://api.example.com'
    expect(resolveApiBaseUrl()).toBe('https://api.example.com')
  })

  it('strips trailing slashes so paths do not double up', () => {
    window.__API_BASE_URL__ = 'https://api.example.com///'
    expect(resolveApiBaseUrl()).toBe('https://api.example.com')
  })

  it('falls back to the build-time env var when nothing is injected', () => {
    delete window.__API_BASE_URL__
    expect(resolveApiBaseUrl()).toBe(import.meta.env.VITE_API_URL || '')
  })

  it('uses the injected value for actual requests', async () => {
    window.__API_BASE_URL__ = 'https://runtime.example.com'
    const fetchMock = mockFetch({ jsonBody: {} })

    await apiRequest('/api/health')

    const [url] = fetchMock.mock.calls[0] as unknown as [string]
    expect(url).toBe('https://runtime.example.com/api/health')
  })
})
