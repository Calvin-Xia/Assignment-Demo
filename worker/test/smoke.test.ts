import { describe, it, expect } from 'vitest'
import { get, post, registerUser } from './helpers'

describe('health', () => {
  it('responds on /', async () => {
    const res = await get('/')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
  })

  it('responds on /api/health', async () => {
    const res = await get('/api/health')
    expect(res.status).toBe(200)
  })

  it('returns 404 JSON for unknown routes', async () => {
    const res = await get('/api/does-not-exist')
    expect(res.status).toBe(404)
    expect(res.body.error).toBeTruthy()
  })
})

describe('harness smoke test', () => {
  it('can register a user against a migrated D1 database', async () => {
    const { token, user } = await registerUser({ nickname: '冒烟测试' })
    expect(token).toBeTruthy()
    expect(user.nickname).toBe('冒烟测试')

    const me = await get<{ user: { id: string } }>('/api/auth/me', token)
    expect(me.status).toBe(200)
    expect(me.body.user.id).toBe(user.id)
  })

  it('rejects unauthenticated access', async () => {
    const res = await post('/api/workspaces', { name: 'x' })
    expect(res.status).toBe(401)
  })
})
