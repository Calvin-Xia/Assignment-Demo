import { Hono } from 'hono'
import { and, eq, sql } from 'drizzle-orm'
import type { AppEnv, TaskStatus } from '../types'
import { createDb } from '../db'
import { assignments, comments, resources, tasks, users, TASK_STATUSES } from '../db/schema'
import { authMiddleware } from '../middleware/auth'
import {
  asEnum,
  asFiniteNumber,
  asString,
  optionalString,
  optionalTimestamp,
  pickField,
} from '../lib/validate'
import { badRequest, forbidden, notFound, requireParam, withValidation } from '../lib/http'
import { getAssignmentAccess, getTaskAccess } from '../lib/access'

const tasksRoute = new Hono<AppEnv>()

const taskSelection = {
  id: tasks.id,
  assignmentId: tasks.assignmentId,
  title: tasks.title,
  description: tasks.description,
  status: tasks.status,
  assigneeId: tasks.assigneeId,
  dueAt: tasks.dueAt,
  order: tasks.order,
  createdBy: tasks.createdBy,
  createdAt: tasks.createdAt,
  updatedAt: tasks.updatedAt,
  assigneeNickname: users.nickname,
  assigneeUsername: users.username,
}

function serializeTask(row: Record<string, any>) {
  return {
    ...row,
    assignee: row.assigneeId
      ? {
          id: row.assigneeId,
          nickname: row.assigneeNickname,
          username: row.assigneeUsername,
        }
      : null,
  }
}

/** Confirms the user id exists; returns false when it does not. */
async function userExists(db: ReturnType<typeof createDb>, userId: string): Promise<boolean> {
  const row = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).get()
  return !!row
}

// GET /api/assignments/:aid/tasks
tasksRoute.get(
  '/assignments/:aid/tasks',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getAssignmentAccess(db, requireParam(c, 'aid'), user.id)
    if (!access) return notFound(c, '作业不存在')
    if ('forbidden' in access) return forbidden(c)

    const rows = await db
      .select(taskSelection)
      .from(tasks)
      .leftJoin(users, eq(users.id, tasks.assigneeId))
      .where(eq(tasks.assignmentId, access.assignment.id))
      .orderBy(tasks.order)
      .all()

    return c.json({ tasks: rows.map(serializeTask) })
  })
)

// POST /api/assignments/:aid/tasks
tasksRoute.post(
  '/assignments/:aid/tasks',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getAssignmentAccess(db, requireParam(c, 'aid'), user.id)
    if (!access) return notFound(c, '作业不存在')
    if ('forbidden' in access) return forbidden(c)

    const body = await c.req.json().catch(() => ({}))
    const title = asString(body.title, '任务标题', { min: 1, max: 200 })
    const description = optionalString(body.description, '描述', { max: 5000 })
    const status: TaskStatus = body.status
      ? asEnum(body.status, TASK_STATUSES, '任务状态')
      : 'todo'
    const dueAtField = pickField(body, 'dueAt', 'due_at')
    const dueAt = dueAtField.present ? optionalTimestamp(dueAtField.value, '截止时间') : null

    const assigneeField = pickField(body, 'assigneeId', 'assignee_id')
    let assigneeId: string | null = null
    if (assigneeField.present && assigneeField.value !== null && assigneeField.value !== '') {
      assigneeId = asString(assigneeField.value, '负责人', { min: 1, max: 64 })
      if (!(await userExists(db, assigneeId))) {
        return badRequest(c, '指定的负责人不存在')
      }
    }

    // New tasks go to the end of their column.
    const maxRow = await db
      .select({ max: sql<number | null>`max(${tasks.order})` })
      .from(tasks)
      .where(and(eq(tasks.assignmentId, access.assignment.id), eq(tasks.status, status)))
      .get()

    const nextOrder = (maxRow?.max ?? 0) + 1

    const id = crypto.randomUUID()
    await db.insert(tasks).values({
      id,
      assignmentId: access.assignment.id,
      title,
      description,
      status,
      assigneeId,
      dueAt,
      order: nextOrder,
      createdBy: user.id,
    })

    const created = await db
      .select(taskSelection)
      .from(tasks)
      .leftJoin(users, eq(users.id, tasks.assigneeId))
      .where(eq(tasks.id, id))
      .get()

    return c.json(serializeTask(created!), 201)
  })
)

// PUT /api/tasks/:id
tasksRoute.put(
  '/tasks/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getTaskAccess(db, requireParam(c, 'id'), user.id)
    if (!access) return notFound(c, '任务不存在')
    if ('forbidden' in access) return forbidden(c)

    const body = await c.req.json().catch(() => ({}))
    const patch: Record<string, unknown> = {}

    if ('title' in body) patch.title = asString(body.title, '任务标题', { min: 1, max: 200 })
    if ('description' in body) patch.description = optionalString(body.description, '描述', { max: 5000 })
    if ('status' in body) patch.status = asEnum(body.status, TASK_STATUSES, '任务状态')

    const dueAt = pickField(body, 'dueAt', 'due_at')
    if (dueAt.present) patch.dueAt = optionalTimestamp(dueAt.value, '截止时间')

    const assignee = pickField(body, 'assigneeId', 'assignee_id')
    if (assignee.present) {
      const raw = assignee.value
      if (raw === null || raw === undefined || raw === '') {
        patch.assigneeId = null
      } else {
        const assigneeId = asString(raw, '负责人', { min: 1, max: 64 })
        if (!(await userExists(db, assigneeId))) {
          return badRequest(c, '指定的负责人不存在')
        }
        patch.assigneeId = assigneeId
      }
    }

    if ('order' in body) patch.order = asFiniteNumber(body.order, '排序值')

    if (Object.keys(patch).length === 0) {
      return badRequest(c, '没有需要更新的字段')
    }

    patch.updatedAt = Math.floor(Date.now() / 1000)

    await db.update(tasks).set(patch).where(eq(tasks.id, access.task.id))

    const updated = await db
      .select(taskSelection)
      .from(tasks)
      .leftJoin(users, eq(users.id, tasks.assigneeId))
      .where(eq(tasks.id, access.task.id))
      .get()

    return c.json(serializeTask(updated!))
  })
)

// PUT /api/tasks/:id/reorder — accepts a fractional order for drag sorting
tasksRoute.put(
  '/tasks/:id/reorder',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getTaskAccess(db, requireParam(c, 'id'), user.id)
    if (!access) return notFound(c, '任务不存在')
    if ('forbidden' in access) return forbidden(c)

    const body = await c.req.json().catch(() => ({}))
    const order = asFiniteNumber(body.newOrder ?? body.order, '排序值')

    const patch: Record<string, unknown> = {
      order,
      updatedAt: Math.floor(Date.now() / 1000),
    }

    if (body.status !== undefined) {
      patch.status = asEnum(body.status, TASK_STATUSES, '任务状态')
    }

    await db.update(tasks).set(patch).where(eq(tasks.id, access.task.id))

    const updated = await db
      .select(taskSelection)
      .from(tasks)
      .leftJoin(users, eq(users.id, tasks.assigneeId))
      .where(eq(tasks.id, access.task.id))
      .get()

    return c.json(serializeTask(updated!))
  })
)

// DELETE /api/tasks/:id — removes dependent resources and comments explicitly
tasksRoute.delete(
  '/tasks/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getTaskAccess(db, requireParam(c, 'id'), user.id)
    if (!access) return notFound(c, '任务不存在')
    if ('forbidden' in access) return forbidden(c)

    // Drop R2 objects before the rows that reference them.
    const files = await db
      .select({ fileKey: resources.fileKey })
      .from(resources)
      .where(eq(resources.taskId, access.task.id))
      .all()

    for (const file of files) {
      if (file.fileKey) {
        await c.env.FILES.delete(file.fileKey)
      }
    }

    await db.delete(resources).where(eq(resources.taskId, access.task.id))
    await db.delete(comments).where(eq(comments.taskId, access.task.id))
    await db.delete(tasks).where(eq(tasks.id, access.task.id))

    return c.json({ success: true })
  })
)

export default tasksRoute
