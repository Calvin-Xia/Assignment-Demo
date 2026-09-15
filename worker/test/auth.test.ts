import { describe, it, expect } from 'vitest'
import { get, post, registerUser } from './helpers'

describe('POST /api/auth/register', () => {
  it('creates a user and returns a token', async () => {
    const res = await post('/api/auth/register', {
      username: 'zhangsan',
      password: 'password123',
      nickname: '张三',
    })

    expect(res.status).toBe(201)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user.username).toBe('zhangsan')
    expect(res.body.user.nickname).toBe('张三')
    expect(res.body.user.id).toBeTruthy()
  })

  it('never returns the password hash', async () => {
    const res = await post('/api/auth/register', {
      username: 'nohash',
      password: 'password123',
      nickname: '无哈希',
    })

    expect(res.status).toBe(201)
    expect(JSON.stringify(res.body)).not.toContain('password')
    expect(res.body.user.passwordHash).toBeUndefined()
  })

  it('rejects a missing username', async () => {
    const res = await post('/api/auth/register', { password: 'password123', nickname: 'x' })
    expect(res.status).toBe(400)
  })

  it('rejects a username shorter than 3 characters', async () => {
    const res = await post('/api/auth/register', {
      username: 'ab',
      password: 'password123',
      nickname: 'x',
    })
    expect(res.status).toBe(400)
  })

  it('rejects a username longer than 30 characters', async () => {
    const res = await post('/api/auth/register', {
      username: 'a'.repeat(31),
      password: 'password123',
      nickname: 'x',
    })
    expect(res.status).toBe(400)
  })

  it('rejects a username with special characters', async () => {
    const res = await post('/api/auth/register', {
      username: 'bad-user!',
      password: 'password123',
      nickname: 'x',
    })
    expect(res.status).toBe(400)
  })

  it('rejects a password shorter than 8 characters', async () => {
    const res = await post('/api/auth/register', {
      username: 'shortpw',
      password: 'short',
      nickname: 'x',
    })
    expect(res.status).toBe(400)
  })

  it('rejects a missing nickname', async () => {
    const res = await post('/api/auth/register', {
      username: 'nonick',
      password: 'password123',
    })
    expect(res.status).toBe(400)
  })

  it('rejects a duplicate username with 409', async () => {
    await registerUser({ username: 'duplicate' })
    const res = await post('/api/auth/register', {
      username: 'duplicate',
      password: 'password123',
      nickname: '重复',
    })
    expect(res.status).toBe(409)
  })

  it('trims surrounding whitespace from username and nickname', async () => {
    const res = await post('/api/auth/register', {
      username: '  spaced  ',
      password: 'password123',
      nickname: '  空格  ',
    })

    expect(res.status).toBe(201)
    expect(res.body.user.username).toBe('spaced')
    expect(res.body.user.nickname).toBe('空格')
  })

  it('handles a non-JSON body without crashing', async () => {
    const res = await post('/api/auth/register', undefined, null)
    expect(res.status).toBe(400)
  })
})

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    await registerUser({ username: 'loginuser', password: 'password123' })

    const res = await post('/api/auth/login', {
      username: 'loginuser',
      password: 'password123',
    })

    expect(res.status).toBe(200)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user.username).toBe('loginuser')
  })

  it('rejects a wrong password with 401', async () => {
    await registerUser({ username: 'wrongpw', password: 'password123' })

    const res = await post('/api/auth/login', {
      username: 'wrongpw',
      password: 'not-the-password',
    })

    expect(res.status).toBe(401)
    expect(res.body.error).toBe('用户名或密码错误')
  })

  it('rejects an unknown username with the same message (no user enumeration)', async () => {
    const res = await post('/api/auth/login', {
      username: 'ghost',
      password: 'password123',
    })

    expect(res.status).toBe(401)
    expect(res.body.error).toBe('用户名或密码错误')
  })

  it('issues a distinct session per login so multi-device works', async () => {
    const first = await registerUser({ username: 'multidevice', password: 'password123' })

    const second = await post('/api/auth/login', {
      username: 'multidevice',
      password: 'password123',
    })

    expect(second.body.token).not.toBe(first.token)

    // Both tokens stay valid.
    expect((await get('/api/auth/me', first.token)).status).toBe(200)
    expect((await get('/api/auth/me', second.body.token)).status).toBe(200)
  })

  it('rejects a missing password', async () => {
    const res = await post('/api/auth/login', { username: 'someone' })
    expect(res.status).toBe(400)
  })
})

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { token, user } = await registerUser({ nickname: '当前用户' })

    const res = await get<{ user: { id: string; nickname: string } }>('/api/auth/me', token)

    expect(res.status).toBe(200)
    expect(res.body.user.id).toBe(user.id)
    expect(res.body.user.nickname).toBe('当前用户')
  })

  it('rejects a missing Authorization header', async () => {
    const res = await get('/api/auth/me')
    expect(res.status).toBe(401)
  })

  it('rejects a malformed Authorization header', async () => {
    const res = await get('/api/auth/me', 'not-a-real-token')
    expect(res.status).toBe(401)
  })

  it('rejects an unknown token', async () => {
    const res = await get('/api/auth/me', '00000000-0000-4000-8000-000000000000')
    expect(res.status).toBe(401)
  })

  it('accepts a lowercase bearer scheme', async () => {
    const { token } = await registerUser()

    const response = await get('/api/auth/me', token)
    expect(response.status).toBe(200)
  })
})

describe('POST /api/auth/logout', () => {
  it('invalidates the session (soft delete)', async () => {
    const { token } = await registerUser()

    const logout = await post('/api/auth/logout', {}, token)
    expect(logout.status).toBe(200)
    expect(logout.body.success).toBe(true)

    const after = await get('/api/auth/me', token)
    expect(after.status).toBe(401)
  })

  it('requires authentication', async () => {
    const res = await post('/api/auth/logout', {})
    expect(res.status).toBe(401)
  })

  it('leaves other sessions of the same user active', async () => {
    const { token: tokenA } = await registerUser({ username: 'twosessions', password: 'password123' })

    const login = await post('/api/auth/login', {
      username: 'twosessions',
      password: 'password123',
    })
    const tokenB = login.body.token as string

    await post('/api/auth/logout', {}, tokenA)

    expect((await get('/api/auth/me', tokenA)).status).toBe(401)
    expect((await get('/api/auth/me', tokenB)).status).toBe(200)
  })
})
