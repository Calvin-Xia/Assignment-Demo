import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import type { AppEnv } from './types'
import auth from './routes/auth'
import workspaces from './routes/workspaces'
import assignments from './routes/assignments'
import tasks from './routes/tasks'
import comments from './routes/comments'
import resources from './routes/resources'

const DEFAULT_ORIGINS = [
  'http://localhost:5175',
  'http://localhost:5173',
  'http://127.0.0.1:5175',
  // Electron 桌面外壳通过自定义 app:// 协议加载渲染层，其 origin 为 app://bundle
  'app://bundle',
]

const app = new Hono<AppEnv>()

app.use('*', logger())

// CORS_ORIGINS is a comma-separated allow-list so production origins can be
// configured per environment without a code change.
app.use('*', (c, next) => {
  const configured = (c.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  const origins = configured.length > 0 ? configured : DEFAULT_ORIGINS

  return cors({
    origin: (requestOrigin) => (origins.includes(requestOrigin) ? requestOrigin : origins[0]),
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    exposeHeaders: ['Content-Disposition'],
    credentials: true,
  })(c, next)
})

app.get('/', (c) => c.json({ status: 'ok', message: 'Assignment Board API' }))
app.get('/api/health', (c) => c.json({ status: 'ok' }))

app.route('/api/auth', auth)
app.route('/api/workspaces', workspaces)
// Nested resource routes (assignments, tasks, comments, resources) share the
// /api prefix and each declares its own full path.
app.route('/api', assignments)
app.route('/api', tasks)
app.route('/api', comments)
app.route('/api', resources)

app.notFound((c) => c.json({ error: '接口不存在' }, 404))

app.onError((err, c) => {
  console.error('[api] unhandled error', err)
  return c.json({ error: '服务器内部错误' }, 500)
})

export default app
