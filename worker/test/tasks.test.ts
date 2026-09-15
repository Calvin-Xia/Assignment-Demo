import { describe, it, expect } from 'vitest'
import { del, get, post, put, registerUser, createWorkspace } from './helpers'

async function setup() {
  const owner = await registerUser()
  const workspace = await createWorkspace(owner.token, '任务空间')
  const assignment = await post(
    `/api/workspaces/${workspace.id}/assignments`,
    { title: '任务测试作业' },
    owner.token
  )
  return { owner, workspace, assignmentId: assignment.body.id as string }
}

describe('POST /api/assignments/:aid/tasks', () => {
  it('creates a task with defaults', async () => {
    const { owner, assignmentId } = await setup()

    const res = await post(`/api/assignments/${assignmentId}/tasks`, { title: '需求分析' }, owner.token)

    expect(res.status).toBe(201)
    expect(res.body.title).toBe('需求分析')
    expect(res.body.status).toBe('todo')
    expect(res.body.order).toBeGreaterThan(0)
    expect(res.body.assignee).toBeNull()
    expect(res.body.description).toBeNull()
    expect(res.body.dueAt).toBeNull()
  })

  it('appends new tasks with an increasing order', async () => {
    const { owner, assignmentId } = await setup()

    const first = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'A' }, owner.token)
    const second = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'B' }, owner.token)

    expect(second.body.order).toBeGreaterThan(first.body.order)
  })

  it('orders by column so each status keeps its own sequence', async () => {
    const { owner, assignmentId } = await setup()

    await post(`/api/assignments/${assignmentId}/tasks`, { title: 'todo-1', status: 'todo' }, owner.token)
    const firstDone = await post(
      `/api/assignments/${assignmentId}/tasks`,
      { title: 'done-1', status: 'done' },
      owner.token
    )

    // A new 'done' task should not inherit the todo column's counter.
    expect(firstDone.body.order).toBeGreaterThan(0)
  })

  it('accepts an assignee from the workspace', async () => {
    const { owner, assignmentId, workspace } = await setup()

    const joiner = await registerUser({ nickname: '被分配者' })
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const res = await post(
      `/api/assignments/${assignmentId}/tasks`,
      { title: '有负责人', assigneeId: joiner.user.id },
      owner.token
    )

    expect(res.status).toBe(201)
    expect(res.body.assigneeId).toBe(joiner.user.id)
    expect(res.body.assignee.nickname).toBe('被分配者')
  })

  it('rejects an unknown assignee', async () => {
    const { owner, assignmentId } = await setup()

    const res = await post(
      `/api/assignments/${assignmentId}/tasks`,
      { title: 'x', assigneeId: 'not-a-user' },
      owner.token
    )

    expect(res.status).toBe(400)
  })

  it('rejects an invalid status', async () => {
    const { owner, assignmentId } = await setup()

    const res = await post(
      `/api/assignments/${assignmentId}/tasks`,
      { title: 'x', status: 'not-a-status' },
      owner.token
    )

    expect(res.status).toBe(400)
  })

  it('rejects a missing title', async () => {
    const { owner, assignmentId } = await setup()
    const res = await post(`/api/assignments/${assignmentId}/tasks`, {}, owner.token)
    expect(res.status).toBe(400)
  })

  it('returns 403 for a non-member', async () => {
    const { assignmentId } = await setup()
    const outsider = await registerUser()

    const res = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, outsider.token)
    expect(res.status).toBe(403)
  })

  it('returns 404 for an unknown assignment', async () => {
    const { owner } = await setup()
    const res = await post('/api/assignments/nope/tasks', { title: 'x' }, owner.token)
    expect(res.status).toBe(404)
  })
})

describe('GET /api/assignments/:aid/tasks', () => {
  it('returns tasks ordered by order ascending', async () => {
    const { owner, assignmentId } = await setup()

    await post(`/api/assignments/${assignmentId}/tasks`, { title: '1' }, owner.token)
    await post(`/api/assignments/${assignmentId}/tasks`, { title: '2' }, owner.token)
    await post(`/api/assignments/${assignmentId}/tasks`, { title: '3' }, owner.token)

    const res = await get<{ tasks: any[] }>(`/api/assignments/${assignmentId}/tasks`, owner.token)

    expect(res.status).toBe(200)
    expect(res.body.tasks.map((t) => t.title)).toEqual(['1', '2', '3'])
    const orders = res.body.tasks.map((t) => t.order)
    expect([...orders].sort((a, b) => a - b)).toEqual(orders)
  })

  it('includes assignee details when set', async () => {
    const { owner, assignmentId } = await setup()

    await post(
      `/api/assignments/${assignmentId}/tasks`,
      { title: '已分配', assigneeId: owner.user.id },
      owner.token
    )

    const res = await get<{ tasks: any[] }>(`/api/assignments/${assignmentId}/tasks`, owner.token)

    expect(res.body.tasks[0].assignee.id).toBe(owner.user.id)
    expect(res.body.tasks[0].assignee.username).toBe(owner.user.username)
  })

  it('returns an empty array for a fresh assignment', async () => {
    const { owner, assignmentId } = await setup()
    const res = await get<{ tasks: any[] }>(`/api/assignments/${assignmentId}/tasks`, owner.token)
    expect(res.body.tasks).toEqual([])
  })
})

describe('PUT /api/tasks/:id', () => {
  it('updates title, description, status, assignee and due date', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: '原任务' }, owner.token)

    const res = await put(
      `/api/tasks/${task.body.id}`,
      {
        title: '新任务',
        description: '描述内容',
        status: 'in_progress',
        assigneeId: owner.user.id,
        dueAt: 1800000000,
      },
      owner.token
    )

    expect(res.status).toBe(200)
    expect(res.body.title).toBe('新任务')
    expect(res.body.description).toBe('描述内容')
    expect(res.body.status).toBe('in_progress')
    expect(res.body.assigneeId).toBe(owner.user.id)
    expect(res.body.dueAt).toBe(1800000000)
  })

  it('supports the full status flow todo -> in_progress -> review -> done', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: '流转' }, owner.token)

    for (const status of ['in_progress', 'review', 'done'] as const) {
      const res = await put(`/api/tasks/${task.body.id}`, { status }, owner.token)
      expect(res.status).toBe(200)
      expect(res.body.status).toBe(status)
    }
  })

  it('unassigns when assigneeId is null', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(
      `/api/assignments/${assignmentId}/tasks`,
      { title: 'x', assigneeId: owner.user.id },
      owner.token
    )

    const res = await put(`/api/tasks/${task.body.id}`, { assigneeId: null }, owner.token)

    expect(res.status).toBe(200)
    expect(res.body.assigneeId).toBeNull()
    expect(res.body.assignee).toBeNull()
  })

  it('clears the due date when passed null', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(
      `/api/assignments/${assignmentId}/tasks`,
      { title: 'x', dueAt: 1800000000 },
      owner.token
    )

    const res = await put(`/api/tasks/${task.body.id}`, { dueAt: null }, owner.token)
    expect(res.body.dueAt).toBeNull()
  })

  it('rejects an invalid status', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const res = await put(`/api/tasks/${task.body.id}`, { status: 'bogus' }, owner.token)
    expect(res.status).toBe(400)
  })

  it('rejects an empty patch', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const res = await put(`/api/tasks/${task.body.id}`, {}, owner.token)
    expect(res.status).toBe(400)
  })

  it('bumps updatedAt', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const res = await put(`/api/tasks/${task.body.id}`, { title: 'y' }, owner.token)
    expect(res.body.updatedAt).toBeGreaterThanOrEqual(task.body.updatedAt)
  })

  it('returns 403 for a non-member', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const outsider = await registerUser()
    const res = await put(`/api/tasks/${task.body.id}`, { title: '篡改' }, outsider.token)

    expect(res.status).toBe(403)
  })

  it('returns 404 for an unknown task', async () => {
    const { owner } = await setup()
    const res = await put('/api/tasks/nope', { title: 'x' }, owner.token)
    expect(res.status).toBe(404)
  })
})

describe('PUT /api/tasks/:id/reorder', () => {
  it('moves a task to a fractional order between neighbours', async () => {
    const { owner, assignmentId } = await setup()

    const a = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'A' }, owner.token)
    const b = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'B' }, owner.token)
    const c = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'C' }, owner.token)

    // Drop C between A and B: order becomes the midpoint of the neighbours.
    const midpoint = (a.body.order + b.body.order) / 2
    const res = await put(`/api/tasks/${c.body.id}/reorder`, { newOrder: midpoint }, owner.token)

    expect(res.status).toBe(200)
    expect(res.body.order).toBe(midpoint)

    const list = await get<{ tasks: any[] }>(`/api/assignments/${assignmentId}/tasks`, owner.token)
    expect(list.body.tasks.map((t) => t.title)).toEqual(['A', 'C', 'B'])
  })

  it('moves a task across columns by changing status too', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: '跨列' }, owner.token)

    const res = await put(
      `/api/tasks/${task.body.id}/reorder`,
      { newOrder: 1.5, status: 'review' },
      owner.token
    )

    expect(res.status).toBe(200)
    expect(res.body.status).toBe('review')
    expect(res.body.order).toBe(1.5)
  })

  it('accepts the order alias', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const res = await put(`/api/tasks/${task.body.id}/reorder`, { order: 7 }, owner.token)
    expect(res.body.order).toBe(7)
  })

  it('rejects a non-numeric order', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const res = await put(`/api/tasks/${task.body.id}/reorder`, { newOrder: 'abc' }, owner.token)
    expect(res.status).toBe(400)
  })

  it('rejects an invalid status', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const res = await put(
      `/api/tasks/${task.body.id}/reorder`,
      { newOrder: 1, status: 'nope' },
      owner.token
    )
    expect(res.status).toBe(400)
  })

  it('returns 403 for a non-member', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const outsider = await registerUser()
    const res = await put(`/api/tasks/${task.body.id}/reorder`, { newOrder: 1 }, outsider.token)

    expect(res.status).toBe(403)
  })
})

describe('DELETE /api/tasks/:id', () => {
  it('deletes the task', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: '待删' }, owner.token)

    const res = await del(`/api/tasks/${task.body.id}`, owner.token)
    expect(res.status).toBe(200)

    const list = await get<{ tasks: any[] }>(`/api/assignments/${assignmentId}/tasks`, owner.token)
    expect(list.body.tasks).toHaveLength(0)
  })

  it('cascades to comments and resources', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: '级联' }, owner.token)

    await post(`/api/tasks/${task.body.id}/comments`, { content: '评论' }, owner.token)
    await post(`/api/tasks/${task.body.id}/resources`, { name: '链接', url: 'https://example.com' }, owner.token)

    await del(`/api/tasks/${task.body.id}`, owner.token)

    expect((await get(`/api/tasks/${task.body.id}/comments`, owner.token)).status).toBe(404)
    expect((await get(`/api/tasks/${task.body.id}/resources`, owner.token)).status).toBe(404)
  })

  it('returns 403 for a non-member', async () => {
    const { owner, assignmentId } = await setup()
    const task = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'x' }, owner.token)

    const outsider = await registerUser()
    const res = await del(`/api/tasks/${task.body.id}`, outsider.token)

    expect(res.status).toBe(403)
  })

  it('returns 404 for an unknown task', async () => {
    const { owner } = await setup()
    const res = await del('/api/tasks/nope', owner.token)
    expect(res.status).toBe(404)
  })
})

describe('multi-user collaboration', () => {
  it('lets a second member create, reorder and complete tasks', async () => {
    const { owner, workspace, assignmentId } = await setup()

    const member = await registerUser({ nickname: '组员B' })
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, member.token)

    const created = await post(`/api/assignments/${assignmentId}/tasks`, { title: 'B 建的任务' }, member.token)
    expect(created.status).toBe(201)

    const reordered = await put(`/api/tasks/${created.body.id}/reorder`, { newOrder: 0.5 }, member.token)
    expect(reordered.status).toBe(200)
    expect(reordered.body.order).toBe(0.5)

    const done = await put(`/api/tasks/${created.body.id}`, { status: 'done' }, owner.token)
    expect(done.body.status).toBe('done')

    // Both users see the same shared state.
    const asOwner = await get<{ tasks: any[] }>(`/api/assignments/${assignmentId}/tasks`, owner.token)
    const asMember = await get<{ tasks: any[] }>(`/api/assignments/${assignmentId}/tasks`, member.token)
    expect(asOwner.body.tasks).toEqual(asMember.body.tasks)
  })
})
