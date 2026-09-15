import { describe, it, expect } from 'vitest'
import { del, get, post, put, registerUser, createWorkspace } from './helpers'

async function setup() {
  const owner = await registerUser()
  const workspace = await createWorkspace(owner.token, '作业测试空间')
  return { owner, workspace }
}

describe('POST /api/workspaces/:wid/assignments', () => {
  it('creates an assignment with all fields', async () => {
    const { owner, workspace } = await setup()

    const res = await post(
      `/api/workspaces/${workspace.id}/assignments`,
      {
        title: '软件工程课程设计',
        description: '小组项目',
        courseName: '软件工程',
        deadline: 1800000000,
      },
      owner.token
    )

    expect(res.status).toBe(201)
    expect(res.body.id).toBeTruthy()
    expect(res.body.title).toBe('软件工程课程设计')
    expect(res.body.description).toBe('小组项目')
    expect(res.body.courseName).toBe('软件工程')
    expect(res.body.deadline).toBe(1800000000)
    expect(res.body.workspaceId).toBe(workspace.id)
    expect(res.body.createdBy).toBe(owner.user.id)
    expect(res.body.isArchived).toBe(0)
    expect(res.body.taskCounts).toEqual({ total: 0, todo: 0, in_progress: 0, review: 0, done: 0 })
  })

  it('accepts an ISO deadline string and normalises to Unix seconds', async () => {
    const { owner, workspace } = await setup()

    const res = await post(
      `/api/workspaces/${workspace.id}/assignments`,
      { title: 'ISO 截止', deadline: '2027-01-01T00:00:00.000Z' },
      owner.token
    )

    expect(res.status).toBe(201)
    expect(res.body.deadline).toBe(Math.floor(Date.parse('2027-01-01T00:00:00.000Z') / 1000))
  })

  it('defaults optional fields to null', async () => {
    const { owner, workspace } = await setup()

    const res = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '仅标题' }, owner.token)

    expect(res.status).toBe(201)
    expect(res.body.description).toBeNull()
    expect(res.body.courseName).toBeNull()
    expect(res.body.deadline).toBeNull()
  })

  it('rejects a missing title', async () => {
    const { owner, workspace } = await setup()
    const res = await post(`/api/workspaces/${workspace.id}/assignments`, {}, owner.token)
    expect(res.status).toBe(400)
  })

  it('rejects an empty title', async () => {
    const { owner, workspace } = await setup()
    const res = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '  ' }, owner.token)
    expect(res.status).toBe(400)
  })

  it('rejects a non-member', async () => {
    const { workspace } = await setup()
    const outsider = await registerUser()

    const res = await post(`/api/workspaces/${workspace.id}/assignments`, { title: 'x' }, outsider.token)
    expect(res.status).toBe(403)
  })

  it('rejects an unknown workspace', async () => {
    const { owner } = await setup()
    const res = await post('/api/workspaces/nope/assignments', { title: 'x' }, owner.token)
    expect(res.status).toBe(404)
  })

  it('requires authentication', async () => {
    const { workspace } = await setup()
    const res = await post(`/api/workspaces/${workspace.id}/assignments`, { title: 'x' })
    expect(res.status).toBe(401)
  })
})

describe('GET /api/workspaces/:wid/assignments', () => {
  it('lists assignments with task counts', async () => {
    const { owner, workspace } = await setup()

    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '计数' }, owner.token)
    await post(`/api/assignments/${created.body.id}/tasks`, { title: '任务1' }, owner.token)
    await post(`/api/assignments/${created.body.id}/tasks`, { title: '任务2', status: 'done' }, owner.token)

    const res = await get<{ assignments: any[] }>(
      `/api/workspaces/${workspace.id}/assignments`,
      owner.token
    )

    expect(res.status).toBe(200)
    expect(res.body.assignments).toHaveLength(1)
    expect(res.body.assignments[0].taskCounts).toEqual({
      total: 2,
      todo: 1,
      in_progress: 0,
      review: 0,
      done: 1,
    })
  })

  it('filters by archived status', async () => {
    const { owner, workspace } = await setup()

    const active = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '进行中' }, owner.token)
    const archived = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '已归档' }, owner.token)
    await put(`/api/assignments/${archived.body.id}`, { isArchived: true }, owner.token)

    const onlyActive = await get<{ assignments: any[] }>(
      `/api/workspaces/${workspace.id}/assignments?archived=0`,
      owner.token
    )
    expect(onlyActive.body.assignments.map((a) => a.id)).toEqual([active.body.id])

    const onlyArchived = await get<{ assignments: any[] }>(
      `/api/workspaces/${workspace.id}/assignments?archived=1`,
      owner.token
    )
    expect(onlyArchived.body.assignments.map((a) => a.id)).toEqual([archived.body.id])

    const all = await get<{ assignments: any[] }>(
      `/api/workspaces/${workspace.id}/assignments`,
      owner.token
    )
    expect(all.body.assignments).toHaveLength(2)
  })

  it('does not leak assignments across workspaces', async () => {
    const alice = await registerUser()
    const bob = await registerUser()

    const aliceWorkspace = await createWorkspace(alice.token, 'Alice')
    const bobWorkspace = await createWorkspace(bob.token, 'Bob')

    await post(`/api/workspaces/${aliceWorkspace.id}/assignments`, { title: 'Alice 作业' }, alice.token)
    await post(`/api/workspaces/${bobWorkspace.id}/assignments`, { title: 'Bob 作业' }, bob.token)

    const res = await get<{ assignments: any[] }>(
      `/api/workspaces/${aliceWorkspace.id}/assignments`,
      alice.token
    )

    expect(res.body.assignments).toHaveLength(1)
    expect(res.body.assignments[0].title).toBe('Alice 作业')
  })

  it('rejects a non-member with 403', async () => {
    const { workspace } = await setup()
    const outsider = await registerUser()

    const res = await get(`/api/workspaces/${workspace.id}/assignments`, outsider.token)
    expect(res.status).toBe(403)
  })

  it('allows a joined member to read assignments', async () => {
    const { owner, workspace } = await setup()
    await post(`/api/workspaces/${workspace.id}/assignments`, { title: '共享作业' }, owner.token)

    const joiner = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const res = await get<{ assignments: any[] }>(
      `/api/workspaces/${workspace.id}/assignments`,
      joiner.token
    )
    expect(res.status).toBe(200)
    expect(res.body.assignments).toHaveLength(1)
  })
})

describe('GET /api/assignments/:id', () => {
  it('returns the assignment for a member', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '详情' }, owner.token)

    const res = await get(`/api/assignments/${created.body.id}`, owner.token)

    expect(res.status).toBe(200)
    expect(res.body.title).toBe('详情')
  })

  it('returns 403 for a non-member', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '详情' }, owner.token)

    const outsider = await registerUser()
    const res = await get(`/api/assignments/${created.body.id}`, outsider.token)

    expect(res.status).toBe(403)
  })

  it('returns 404 for an unknown assignment', async () => {
    const { owner } = await setup()
    const res = await get('/api/assignments/nope', owner.token)
    expect(res.status).toBe(404)
  })
})

describe('PUT /api/assignments/:id', () => {
  it('updates allowed fields and bumps updatedAt', async () => {
    const { owner, workspace } = await setup()
    const created = await post(
      `/api/workspaces/${workspace.id}/assignments`,
      { title: '原标题', description: '原描述' },
      owner.token
    )

    const res = await put(
      `/api/assignments/${created.body.id}`,
      { title: '新标题', description: '新描述', courseName: '新课程', deadline: 1900000000 },
      owner.token
    )

    expect(res.status).toBe(200)
    expect(res.body.title).toBe('新标题')
    expect(res.body.description).toBe('新描述')
    expect(res.body.courseName).toBe('新课程')
    expect(res.body.deadline).toBe(1900000000)
    expect(res.body.updatedAt).toBeGreaterThanOrEqual(created.body.updatedAt)
  })

  it('clears nullable fields when passed null', async () => {
    const { owner, workspace } = await setup()
    const created = await post(
      `/api/workspaces/${workspace.id}/assignments`,
      { title: '清空', description: '有描述', deadline: 1800000000 },
      owner.token
    )

    const res = await put(
      `/api/assignments/${created.body.id}`,
      { description: null, deadline: null },
      owner.token
    )

    expect(res.status).toBe(200)
    expect(res.body.description).toBeNull()
    expect(res.body.deadline).toBeNull()
  })

  it('archives and unarchives', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '归档' }, owner.token)

    const archived = await put(`/api/assignments/${created.body.id}`, { isArchived: true }, owner.token)
    expect(archived.body.isArchived).toBe(1)

    const restored = await put(`/api/assignments/${created.body.id}`, { isArchived: false }, owner.token)
    expect(restored.body.isArchived).toBe(0)
  })

  it('rejects an empty patch', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '空' }, owner.token)

    const res = await put(`/api/assignments/${created.body.id}`, {}, owner.token)
    expect(res.status).toBe(400)
  })

  it('rejects an empty title', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '标题' }, owner.token)

    const res = await put(`/api/assignments/${created.body.id}`, { title: '' }, owner.token)
    expect(res.status).toBe(400)
  })

  it('returns 403 for a non-member', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '标题' }, owner.token)

    const outsider = await registerUser()
    const res = await put(`/api/assignments/${created.body.id}`, { title: '篡改' }, outsider.token)

    expect(res.status).toBe(403)
  })

  it('lets a regular member update (collaborative editing)', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '协作' }, owner.token)

    const joiner = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const res = await put(`/api/assignments/${created.body.id}`, { title: '组员改的' }, joiner.token)
    expect(res.status).toBe(200)
    expect(res.body.title).toBe('组员改的')
  })
})

describe('DELETE /api/assignments/:id', () => {
  it('deletes the assignment and cascades to tasks, resources and comments', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '待删除' }, owner.token)

    const task = await post(`/api/assignments/${created.body.id}/tasks`, { title: '任务' }, owner.token)
    await post(`/api/tasks/${task.body.id}/comments`, { content: '评论' }, owner.token)
    await post(`/api/tasks/${task.body.id}/resources`, { name: '链接', url: 'https://example.com' }, owner.token)

    const res = await del(`/api/assignments/${created.body.id}`, owner.token)
    expect(res.status).toBe(200)

    expect((await get(`/api/assignments/${created.body.id}`, owner.token)).status).toBe(404)
    expect((await get(`/api/tasks/${task.body.id}/comments`, owner.token)).status).toBe(404)
    expect((await get(`/api/tasks/${task.body.id}/resources`, owner.token)).status).toBe(404)

    const list = await get<{ assignments: any[] }>(
      `/api/workspaces/${workspace.id}/assignments`,
      owner.token
    )
    expect(list.body.assignments).toHaveLength(0)
  })

  it('returns 403 for a non-member', async () => {
    const { owner, workspace } = await setup()
    const created = await post(`/api/workspaces/${workspace.id}/assignments`, { title: '受保护' }, owner.token)

    const outsider = await registerUser()
    const res = await del(`/api/assignments/${created.body.id}`, outsider.token)

    expect(res.status).toBe(403)
  })

  it('returns 404 for an unknown assignment', async () => {
    const { owner } = await setup()
    const res = await del('/api/assignments/nope', owner.token)
    expect(res.status).toBe(404)
  })
})
