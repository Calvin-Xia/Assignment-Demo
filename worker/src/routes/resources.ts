import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import type { AppEnv } from '../types'
import { createDb } from '../db'
import { resources, users } from '../db/schema'
import { authMiddleware } from '../middleware/auth'
import { asString, optionalString } from '../lib/validate'
import { badRequest, forbidden, notFound, requireParam, withValidation } from '../lib/http'
import { getTaskAccess } from '../lib/access'

const resourcesRoute = new Hono<AppEnv>()

/** 25 MB — R2 single-put limit is well above this; keeps D1 rows small. */
const MAX_FILE_BYTES = 25 * 1024 * 1024

const resourceSelection = {
  id: resources.id,
  taskId: resources.taskId,
  name: resources.name,
  type: resources.type,
  url: resources.url,
  fileKey: resources.fileKey,
  fileSize: resources.fileSize,
  mimeType: resources.mimeType,
  createdBy: resources.createdBy,
  createdAt: resources.createdAt,
  creatorNickname: users.nickname,
}

function serializeResource(row: Record<string, any>) {
  return {
    id: row.id,
    taskId: row.taskId,
    name: row.name,
    type: row.type,
    url: row.url,
    fileSize: row.fileSize,
    mimeType: row.mimeType,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    creatorNickname: row.creatorNickname,
    // `fileKey` is intentionally omitted: clients address files by resource id.
    downloadUrl: row.type === 'file' ? `/api/resources/${row.id}/download` : row.url,
  }
}

// GET /api/tasks/:tid/resources
resourcesRoute.get(
  '/tasks/:tid/resources',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getTaskAccess(db, requireParam(c, 'tid'), user.id)
    if (!access) return notFound(c, '任务不存在')
    if ('forbidden' in access) return forbidden(c)

    const rows = await db
      .select(resourceSelection)
      .from(resources)
      .leftJoin(users, eq(users.id, resources.createdBy))
      .where(eq(resources.taskId, access.task.id))
      .orderBy(resources.createdAt)
      .all()

    return c.json({ resources: rows.map(serializeResource) })
  })
)

// POST /api/tasks/:tid/resources — accepts JSON (link) or multipart (file)
resourcesRoute.post(
  '/tasks/:tid/resources',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const access = await getTaskAccess(db, requireParam(c, 'tid'), user.id)
    if (!access) return notFound(c, '任务不存在')
    if ('forbidden' in access) return forbidden(c)

    const contentType = c.req.header('Content-Type') ?? ''

    if (contentType.includes('multipart/form-data')) {
      const form = await c.req.formData()
      const file = form.get('file')

      if (!(file instanceof File)) {
        return badRequest(c, '缺少上传文件')
      }
      if (file.size === 0) {
        return badRequest(c, '不能上传空文件')
      }
      if (file.size > MAX_FILE_BYTES) {
        return badRequest(c, `文件大小不能超过 ${MAX_FILE_BYTES / 1024 / 1024} MB`)
      }

      const id = crypto.randomUUID()
      const safeName = file.name.replace(/[^\w.\-\u4e00-\u9fa5]/g, '_').slice(0, 120) || 'file'
      const fileKey = `tasks/${access.task.id}/${id}/${safeName}`

      await c.env.FILES.put(fileKey, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type || 'application/octet-stream' },
      })

      await db.insert(resources).values({
        id,
        taskId: access.task.id,
        name: file.name || safeName,
        type: 'file',
        fileKey,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        createdBy: user.id,
      })

      const created = await db
        .select(resourceSelection)
        .from(resources)
        .leftJoin(users, eq(users.id, resources.createdBy))
        .where(eq(resources.id, id))
        .get()

      return c.json(serializeResource(created!), 201)
    }

    const body = await c.req.json().catch(() => ({}))
    const name = asString(body.name, '资源名称', { min: 1, max: 200 })
    const url = asString(body.url, '链接地址', { min: 1, max: 2000 })

    if (!/^https?:\/\//i.test(url)) {
      return badRequest(c, '链接必须以 http:// 或 https:// 开头')
    }

    const id = crypto.randomUUID()
    await db.insert(resources).values({
      id,
      taskId: access.task.id,
      name,
      type: 'link',
      url,
      mimeType: optionalString(body.mimeType, 'MIME 类型', { max: 200 }),
      createdBy: user.id,
    })

    const created = await db
      .select(resourceSelection)
      .from(resources)
      .leftJoin(users, eq(users.id, resources.createdBy))
      .where(eq(resources.id, id))
      .get()

    return c.json(serializeResource(created!), 201)
  })
)

// GET /api/resources/:id/download — streams the R2 object
resourcesRoute.get(
  '/resources/:id/download',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const resource = await db
      .select()
      .from(resources)
      .where(eq(resources.id, requireParam(c, 'id')))
      .get()

    if (!resource) return notFound(c, '资源不存在')

    const access = await getTaskAccess(db, resource.taskId, user.id)
    if (!access || 'forbidden' in access) return forbidden(c)

    if (resource.type === 'link' || !resource.fileKey) {
      return badRequest(c, '该资源不是文件')
    }

    const object = await c.env.FILES.get(resource.fileKey)
    if (!object) return notFound(c, '文件不存在或已被删除')

    const headers = new Headers()
    headers.set('Content-Type', resource.mimeType ?? 'application/octet-stream')
    headers.set('Content-Length', String(resource.fileSize ?? object.size))
    headers.set(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(resource.name)}`
    )

    return new Response(object.body, { headers })
  })
)

// DELETE /api/resources/:id — removes the R2 object and the row
resourcesRoute.delete(
  '/resources/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const resource = await db
      .select()
      .from(resources)
      .where(eq(resources.id, requireParam(c, 'id')))
      .get()

    if (!resource) return notFound(c, '资源不存在')

    const access = await getTaskAccess(db, resource.taskId, user.id)
    if (!access || 'forbidden' in access) return forbidden(c)

    if (resource.fileKey) {
      await c.env.FILES.delete(resource.fileKey)
    }

    await db.delete(resources).where(eq(resources.id, resource.id))

    return c.json({ success: true })
  })
)

export default resourcesRoute
