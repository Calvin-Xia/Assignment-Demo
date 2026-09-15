import { Hono } from 'hono'
import type { Bindings, Variables } from '../types'
import { createDb } from '../db'
import { users } from '../db/schema'
import { eq } from 'drizzle-orm'
import { hashPassword, verifyPassword } from '../lib/crypto'
import { createSession, deleteSession } from '../lib/session'
import { authMiddleware, extractBearerToken } from '../middleware/auth'

const auth = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// POST /register
auth.post('/register', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  const username = typeof body.username === 'string' ? body.username.trim() : body.username
  const nickname = typeof body.nickname === 'string' ? body.nickname.trim() : body.nickname
  const password = body.password

  if (!username || typeof username !== 'string') {
    return c.json({ error: '用户名是必填项' }, 400)
  }
  if (username.length < 3 || username.length > 30) {
    return c.json({ error: '用户名长度必须在 3-30 个字符之间' }, 400)
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return c.json({ error: '用户名只能包含字母、数字和下划线' }, 400)
  }
  if (!password || typeof password !== 'string') {
    return c.json({ error: '密码是必填项' }, 400)
  }
  if (password.length < 8) {
    return c.json({ error: '密码长度不能少于 8 个字符' }, 400)
  }
  if (!nickname || typeof nickname !== 'string') {
    return c.json({ error: '昵称是必填项' }, 400)
  }
  if (nickname.length < 1 || nickname.length > 50) {
    return c.json({ error: '昵称长度必须在 1-50 个字符之间' }, 400)
  }

  const db = createDb(c.env.DB)

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .get()

  if (existing) {
    return c.json({ error: '用户名已存在' }, 409)
  }

  const userId = crypto.randomUUID()
  const passwordHash = await hashPassword(password)

  try {
    await db.insert(users).values({
      id: userId,
      username,
      passwordHash,
      nickname,
    })
  } catch (err) {
    // 并发注册同一用户名时，唯一约束会让 insert 抛错；映射为 409 而非 500
    const message = err instanceof Error ? err.message : String(err)
    if (/UNIQUE constraint failed/i.test(message)) {
      return c.json({ error: '用户名已存在' }, 409)
    }
    throw err
  }

  const token = await createSession(db, userId)

  return c.json(
    {
      user: { id: userId, username, nickname },
      token,
    },
    201
  )
})

// POST /login
auth.post('/login', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  const username = typeof body.username === 'string' ? body.username.trim() : body.username
  const password = body.password

  if (!username || !password) {
    return c.json({ error: '用户名和密码是必填项' }, 400)
  }

  const db = createDb(c.env.DB)

  const user = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .get()

  if (!user) {
    return c.json({ error: '用户名或密码错误' }, 401)
  }

  const valid = await verifyPassword(user.passwordHash, password)

  if (!valid) {
    return c.json({ error: '用户名或密码错误' }, 401)
  }

  const token = await createSession(db, user.id)

  return c.json({
    user: { id: user.id, username: user.username, nickname: user.nickname },
    token,
  })
})

// POST /logout (requires auth)
auth.post('/logout', authMiddleware, async (c) => {
  const token = extractBearerToken(c.req.header('Authorization'))

  if (!token) {
    return c.json({ error: 'Unauthorized: Missing token' }, 401)
  }

  const db = createDb(c.env.DB)
  await deleteSession(db, token)

  return c.json({ success: true })
})

// GET /me (requires auth)
auth.get('/me', authMiddleware, async (c) => {
  const user = c.get('user')

  return c.json({
    user: {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
    },
  })
})

export default auth
