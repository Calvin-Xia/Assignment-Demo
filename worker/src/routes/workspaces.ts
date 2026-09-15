import { Hono } from 'hono'
import { and, eq, sql } from 'drizzle-orm'
import type { AppEnv, WorkspaceRole } from '../types'
import { createDb } from '../db'
import { users, workspaceMembers, workspaces } from '../db/schema'
import { authMiddleware } from '../middleware/auth'
import { generateUniqueInviteCode, isValidInviteCodeFormat } from '../lib/invite'
import { asString } from '../lib/validate'
import { badRequest, conflict, forbidden, notFound, requireParam, withValidation } from '../lib/http'
import { getWorkspaceRole, workspaceExists } from '../lib/access'

const workspacesRoute = new Hono<AppEnv>()

function serializeWorkspace(
  row: {
    id: string
    name: string
    inviteCode: string
    createdBy: string
    createdAt: number
  },
  role: WorkspaceRole,
  memberCount: number,
  joinedAt?: number
) {
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.inviteCode,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    role,
    memberCount,
    ...(joinedAt !== undefined ? { joinedAt } : {}),
  }
}

async function countMembers(db: ReturnType<typeof createDb>, workspaceId: string): Promise<number> {
  const row = await db
    .select({ count: sql<number>`count(*)` })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId))
    .get()

  return Number(row?.count ?? 0)
}

// POST /api/workspaces — create a workspace; creator becomes admin
workspacesRoute.post(
  '/',
  authMiddleware,
  withValidation(async (c) => {
    const body = await c.req.json().catch(() => ({}))
    const name = asString(body.name, '工作空间名称', { min: 1, max: 50 })

    const user = c.get('user')
    const db = createDb(c.env.DB)

    const workspaceId = crypto.randomUUID()
    const inviteCode = await generateUniqueInviteCode(db)

    await db.insert(workspaces).values({
      id: workspaceId,
      name,
      inviteCode,
      createdBy: user.id,
    })

    await db.insert(workspaceMembers).values({
      id: crypto.randomUUID(),
      workspaceId,
      userId: user.id,
      role: 'admin',
    })

    const created = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId)).get()

    return c.json(
      serializeWorkspace(created!, 'admin', 1, created!.createdAt),
      201
    )
  })
)

// POST /api/workspaces/join — join via invite code
workspacesRoute.post(
  '/join',
  authMiddleware,
  withValidation(async (c) => {
    const body = await c.req.json().catch(() => ({}))
    const raw = asString(body.inviteCode ?? body.invite_code, '邀请码', { min: 1, max: 12 })
    const inviteCode = raw.toUpperCase()

    if (!isValidInviteCodeFormat(inviteCode)) {
      return badRequest(c, '邀请码格式不正确')
    }

    const user = c.get('user')
    const db = createDb(c.env.DB)

    const workspace = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.inviteCode, inviteCode))
      .get()

    if (!workspace) {
      return notFound(c, '邀请码无效')
    }

    const existing = await getWorkspaceRole(db, workspace.id, user.id)
    if (existing) {
      return conflict(c, '你已经是该工作空间的成员')
    }

    await db.insert(workspaceMembers).values({
      id: crypto.randomUUID(),
      workspaceId: workspace.id,
      userId: user.id,
      role: 'member',
    })

    const memberCount = await countMembers(db, workspace.id)

    return c.json(serializeWorkspace(workspace, 'member', memberCount, Math.floor(Date.now() / 1000)))
  })
)

// GET /api/workspaces — workspaces the caller belongs to
workspacesRoute.get(
  '/',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)

    const rows = await db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        inviteCode: workspaces.inviteCode,
        createdBy: workspaces.createdBy,
        createdAt: workspaces.createdAt,
        role: workspaceMembers.role,
        joinedAt: workspaceMembers.joinedAt,
        memberCount: sql<number>`(
          select count(*) from workspace_members wm2
          where wm2.workspace_id = ${workspaces.id}
        )`,
      })
      .from(workspaces)
      .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, user.id))
      .orderBy(workspaces.createdAt)
      .all()

    return c.json({
      workspaces: rows.map((row) =>
        serializeWorkspace(
          row,
          row.role as WorkspaceRole,
          Number(row.memberCount),
          row.joinedAt
        )
      ),
    })
  })
)

// GET /api/workspaces/:id — workspace detail (members only)
workspacesRoute.get(
  '/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)
    const workspaceId = requireParam(c, 'id')

    const workspace = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .get()

    if (!workspace) return notFound(c, '工作空间不存在')

    const role = await getWorkspaceRole(db, workspaceId, user.id)
    if (!role) return forbidden(c)

    const memberCount = await countMembers(db, workspaceId)

    return c.json(serializeWorkspace(workspace, role, memberCount))
  })
)

// GET /api/workspaces/:id/members — member list with nicknames
workspacesRoute.get(
  '/:id/members',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)
    const workspaceId = requireParam(c, 'id')

    if (!(await workspaceExists(db, workspaceId))) {
      return notFound(c, '工作空间不存在')
    }

    const role = await getWorkspaceRole(db, workspaceId, user.id)
    if (!role) return forbidden(c)

    const rows = await db
      .select({
        id: workspaceMembers.id,
        userId: workspaceMembers.userId,
        username: users.username,
        nickname: users.nickname,
        role: workspaceMembers.role,
        joinedAt: workspaceMembers.joinedAt,
      })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .where(eq(workspaceMembers.workspaceId, workspaceId))
      // `joined_at` only has second resolution, so members joining in the same
      // second would otherwise come back in an arbitrary, unstable order.
      // Admins first, then by join time, then by id as a deterministic tiebreak.
      .orderBy(workspaceMembers.role, workspaceMembers.joinedAt, workspaceMembers.id)
      .all()

    return c.json({ members: rows })
  })
)

// POST /api/workspaces/:id/invite/regenerate — admin only
workspacesRoute.post(
  '/:id/invite/regenerate',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)
    const workspaceId = requireParam(c, 'id')

    if (!(await workspaceExists(db, workspaceId))) {
      return notFound(c, '工作空间不存在')
    }

    const role = await getWorkspaceRole(db, workspaceId, user.id)
    if (!role) return forbidden(c)
    if (role !== 'admin') return forbidden(c, '仅管理员可以重置邀请码')

    const inviteCode = await generateUniqueInviteCode(db)
    await db.update(workspaces).set({ inviteCode }).where(eq(workspaces.id, workspaceId))

    return c.json({ inviteCode })
  })
)

// DELETE /api/workspaces/:id — admin only, removes the workspace and its data
workspacesRoute.delete(
  '/:id',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)
    const workspaceId = requireParam(c, 'id')

    if (!(await workspaceExists(db, workspaceId))) {
      return notFound(c, '工作空间不存在')
    }

    const role = await getWorkspaceRole(db, workspaceId, user.id)
    if (!role) return forbidden(c)
    if (role !== 'admin') return forbidden(c, '仅管理员可以删除工作空间')

    await db.delete(workspaces).where(eq(workspaces.id, workspaceId))

    return c.json({ success: true })
  })
)

// DELETE /api/workspaces/:id/members/:memberId — admin removes a member
workspacesRoute.delete(
  '/:id/members/:memberId',
  authMiddleware,
  withValidation(async (c) => {
    const user = c.get('user')
    const db = createDb(c.env.DB)
    const workspaceId = requireParam(c, 'id')
    const memberId = requireParam(c, 'memberId')

    const role = await getWorkspaceRole(db, workspaceId, user.id)
    if (!role) return forbidden(c)
    if (role !== 'admin') return forbidden(c, '仅管理员可以移除成员')

    const member = await db
      .select()
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.id, memberId), eq(workspaceMembers.workspaceId, workspaceId)))
      .get()

    if (!member) return notFound(c, '成员不存在')

    if (member.userId === user.id) {
      return badRequest(c, '不能移除自己，请直接退出或删除工作空间')
    }

    await db.delete(workspaceMembers).where(eq(workspaceMembers.id, memberId))

    return c.json({ success: true })
  })
)

export default workspacesRoute
