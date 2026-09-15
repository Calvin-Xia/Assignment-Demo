import { createMiddleware } from 'hono/factory'
import type { Bindings, Variables } from '../types'
import { createDb } from '../db'
import { validateSession } from '../lib/session'

// 从 Authorization 头中提取 Bearer token（scheme 大小写不敏感，允许任意数量空格）
export function extractBearerToken(header: string | undefined): string | null {
  const match = /^Bearer\s+(.+)$/i.exec(header ?? '')
  return match ? match[1].trim() : null
}

export const authMiddleware = createMiddleware<{
  Bindings: Bindings
  Variables: Variables
}>(async (c, next) => {
  const token = extractBearerToken(c.req.header('Authorization'))

  if (!token) {
    return c.json({ error: 'Unauthorized: Missing or invalid token' }, 401)
  }

  const db = createDb(c.env.DB)
  const user = await validateSession(db, token)

  if (!user) {
    return c.json({ error: 'Unauthorized: Invalid or expired session' }, 401)
  }

  c.set('user', user)
  await next()
})
