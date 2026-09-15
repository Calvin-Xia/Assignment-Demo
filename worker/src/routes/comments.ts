import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import type { AppEnv } from '../types'
import { createDb } from '../db'
import { comments, users } from '../db/schema'
import { authMiddleware } from '../middleware/auth'
import { asString } from '../lib/validate'
import { forbidden, notFound, requireParam, withValidation } from '../lib/http'
import { getTaskAccess } from '../lib/access'

const commentsRoute = new Hono<AppEnv>()

// GET /api/tasks/:tid/comments
commentsRoute.get(
  '/tasks/:tid/comments',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getTaskAccess(db, requireParam(c, 'tid'), user.id)
    if (!access) return notFound(c, '任务不存在')
    if ('forbidden' in access) return forbidden(c)

    const rows = await db
      .select({
        id: comments.id,
        taskId: comments.taskId,
        userId: comments.userId,
        content: comments.content,
        createdAt: comments.createdAt,
        nickname: users.nickname,
        username: users.username,
      })
      .from(comments)
      .innerJoin(users, eq(users.id, comments.userId))
      .where(eq(comments.taskId, access.task.id))
      .orderBy(comments.createdAt)
      .all()

    return c.json({
      comments: rows.map((row) => ({
        ...row,
        author: { id: row.userId, nickname: row.nickname, username: row.username },
      })),
    })
  })
)

// POST /api/tasks/:tid/comments
commentsRoute.post(
  '/tasks/:tid/comments',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getTaskAccess(db, requireParam(c, 'tid'), user.id)
    if (!access) return notFound(c, '任务不存在')
    if ('forbidden' in access) return forbidden(c)

    const body = await c.req.json().catch(() => ({}))
    const content = asString(body.content, '评论内容', { min: 1, max: 2000 })

    const id = crypto.randomUUID()
    await db.insert(comments).values({
      id,
      taskId: access.task.id,
      userId: user.id,
      content,
    })

    const created = await db
      .select({
        id: comments.id,
        taskId: comments.taskId,
        userId: comments.userId,
        content: comments.content,
        createdAt: comments.createdAt,
        nickname: users.nickname,
        username: users.username,
      })
      .from(comments)
      .innerJoin(users, eq(users.id, comments.userId))
      .where(eq(comments.id, id))
      .get()

    return c.json(
      {
        ...created,
        author: { id: user.id, nickname: created!.nickname, username: created!.username },
      },
      201
    )
  })
)

// DELETE /api/comments/:id — author only
commentsRoute.delete(
  '/comments/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const comment = await db
      .select()
      .from(comments)
      .where(eq(comments.id, requireParam(c, 'id')))
      .get()

    if (!comment) return notFound(c, '评论不存在')

    const access = await getTaskAccess(db, comment.taskId, user.id)
    if (!access || 'forbidden' in access) return forbidden(c)

    if (comment.userId !== user.id && access.role !== 'admin') {
      return forbidden(c, '只能删除自己的评论')
    }

    await db.delete(comments).where(eq(comments.id, comment.id))

    return c.json({ success: true })
  })
)

export default commentsRoute
