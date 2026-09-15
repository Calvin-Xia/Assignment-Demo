import { Hono } from 'hono'
import { and, eq, sql } from 'drizzle-orm'
import type { AppEnv } from '../types'
import { createDb } from '../db'
import { assignments, tasks } from '../db/schema'
import { authMiddleware } from '../middleware/auth'
import { asString, optionalBooleanInt, optionalString, optionalTimestamp, pickField } from '../lib/validate'
import { badRequest, forbidden, notFound, requireParam, withValidation } from '../lib/http'
import { getAssignmentAccess, getWorkspaceRole, workspaceExists } from '../lib/access'

const assignmentsRoute = new Hono<AppEnv>()

async function taskCounts(db: ReturnType<typeof createDb>, assignmentId: string) {
  const rows = await db
    .select({
      status: tasks.status,
      count: sql<number>`count(*)`,
    })
    .from(tasks)
    .where(eq(tasks.assignmentId, assignmentId))
    .groupBy(tasks.status)
    .all()

  const counts = { total: 0, todo: 0, in_progress: 0, review: 0, done: 0 }
  for (const row of rows) {
    const n = Number(row.count)
    counts.total += n
    if (row.status in counts) {
      counts[row.status as keyof typeof counts] = n
    }
  }
  return counts
}

// GET /api/workspaces/:wid/assignments?archived=0|1
assignmentsRoute.get(
  '/workspaces/:wid/assignments',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)
    const workspaceId = requireParam(c, 'wid')

    if (!(await workspaceExists(db, workspaceId))) {
      return notFound(c, '工作空间不存在')
    }

    const role = await getWorkspaceRole(db, workspaceId, user.id)
    if (!role) return forbidden(c)

    const archivedParam = c.req.query('archived')
    const archivedFilter = optionalBooleanInt(archivedParam, 'archived')

    const conditions = [eq(assignments.workspaceId, workspaceId)]
    if (archivedFilter !== null) {
      conditions.push(eq(assignments.isArchived, archivedFilter))
    }

    const rows = await db
      .select()
      .from(assignments)
      .where(and(...conditions))
      .orderBy(sql`${assignments.updatedAt} desc`)
      .all()

    const withCounts = await Promise.all(
      rows.map(async (row) => ({
        ...row,
        taskCounts: await taskCounts(db, row.id),
      }))
    )

    return c.json({ assignments: withCounts })
  })
)

// POST /api/workspaces/:wid/assignments
assignmentsRoute.post(
  '/workspaces/:wid/assignments',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)
    const workspaceId = requireParam(c, 'wid')

    if (!(await workspaceExists(db, workspaceId))) {
      return notFound(c, '工作空间不存在')
    }

    const role = await getWorkspaceRole(db, workspaceId, user.id)
    if (!role) return forbidden(c)

    const body = await c.req.json().catch(() => ({}))
    const title = asString(body.title, '作业标题', { min: 1, max: 200 })
    const description = optionalString(body.description, '描述', { max: 5000 })
    const courseName = optionalString(body.courseName ?? body.course_name, '课程名称', { max: 100 })
    const deadline = optionalTimestamp(body.deadline, '截止时间')

    const id = crypto.randomUUID()
    await db.insert(assignments).values({
      id,
      workspaceId,
      title,
      description,
      courseName,
      deadline,
      createdBy: user.id,
    })

    const created = await db.select().from(assignments).where(eq(assignments.id, id)).get()

    return c.json({ ...created, taskCounts: { total: 0, todo: 0, in_progress: 0, review: 0, done: 0 } }, 201)
  })
)

// GET /api/assignments/:id
assignmentsRoute.get(
  '/assignments/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getAssignmentAccess(db, requireParam(c, 'id'), user.id)
    if (!access) return notFound(c, '作业不存在')
    if ('forbidden' in access) return forbidden(c)

    return c.json({
      ...access.assignment,
      taskCounts: await taskCounts(db, access.assignment.id),
    })
  })
)

// PUT /api/assignments/:id
assignmentsRoute.put(
  '/assignments/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getAssignmentAccess(db, requireParam(c, 'id'), user.id)
    if (!access) return notFound(c, '作业不存在')
    if ('forbidden' in access) return forbidden(c)

    const body = await c.req.json().catch(() => ({}))
    const patch: Record<string, unknown> = {}

    if ('title' in body) patch.title = asString(body.title, '作业标题', { min: 1, max: 200 })
    if ('description' in body) patch.description = optionalString(body.description, '描述', { max: 5000 })

    const courseName = pickField(body, 'courseName', 'course_name')
    if (courseName.present) {
      patch.courseName = optionalString(courseName.value, '课程名称', { max: 100 })
    }

    if ('deadline' in body) patch.deadline = optionalTimestamp(body.deadline, '截止时间')

    const archived = pickField(body, 'isArchived', 'is_archived')
    if (archived.present) {
      const value = optionalBooleanInt(archived.value, '归档状态')
      if (value !== null) patch.isArchived = value
    }

    if (Object.keys(patch).length === 0) {
      return badRequest(c, '没有需要更新的字段')
    }

    patch.updatedAt = Math.floor(Date.now() / 1000)

    await db.update(assignments).set(patch).where(eq(assignments.id, access.assignment.id))

    const updated = await db
      .select()
      .from(assignments)
      .where(eq(assignments.id, access.assignment.id))
      .get()

    return c.json({ ...updated, taskCounts: await taskCounts(db, access.assignment.id) })
  })
)

// DELETE /api/assignments/:id — removes dependent tasks (and their children) explicitly
assignmentsRoute.delete(
  '/assignments/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getAssignmentAccess(db, requireParam(c, 'id'), user.id)
    if (!access) return notFound(c, '作业不存在')
    if ('forbidden' in access) return forbidden(c)

    // D1 does not guarantee ON DELETE CASCADE is enforced, so delete children
    // explicitly rather than relying on the FK pragma.
    await db.delete(tasks).where(eq(tasks.assignmentId, access.assignment.id))
    await db.delete(assignments).where(eq(assignments.id, access.assignment.id))

    return c.json({ success: true })
  })
)

export default assignmentsRoute
