import { describe, it, expect } from 'vitest'
import { del, get, post, registerUser, createWorkspace } from './helpers'

async function setup() {
  const owner = await registerUser({ nickname: '评论者' })
  const workspace = await createWorkspace(owner.token, '评论空间')
  const assignment = await post(
    `/api/workspaces/${workspace.id}/assignments`,
    { title: '评论作业' },
    owner.token
  )
  const task = await post(
    `/api/assignments/${assignment.body.id}/tasks`,
    { title: '评论任务' },
    owner.token
  )
  return { owner, workspace, taskId: task.body.id as string }
}

describe('POST /api/tasks/:tid/comments', () => {
  it('creates a comment and returns the author', async () => {
    const { owner, taskId } = await setup()

    const res = await post(`/api/tasks/${taskId}/comments`, { content: '这个任务完成了' }, owner.token)

    expect(res.status).toBe(201)
    expect(res.body.content).toBe('这个任务完成了')
    expect(res.body.userId).toBe(owner.user.id)
    expect(res.body.author.nickname).toBe('评论者')
    expect(res.body.createdAt).toBeGreaterThan(0)
  })

  it('rejects empty content', async () => {
    const { owner, taskId } = await setup()

    expect((await post(`/api/tasks/${taskId}/comments`, { content: '' }, owner.token)).status).toBe(400)
    expect((await post(`/api/tasks/${taskId}/comments`, { content: '   ' }, owner.token)).status).toBe(400)
  })

  it('rejects missing content', async () => {
    const { owner, taskId } = await setup()
    const res = await post(`/api/tasks/${taskId}/comments`, {}, owner.token)
    expect(res.status).toBe(400)
  })

  it('rejects content longer than 2000 characters', async () => {
    const { owner, taskId } = await setup()
    const res = await post(`/api/tasks/${taskId}/comments`, { content: 'x'.repeat(2001) }, owner.token)
    expect(res.status).toBe(400)
  })

  it('returns 403 for a non-member', async () => {
    const { taskId } = await setup()
    const outsider = await registerUser()

    const res = await post(`/api/tasks/${taskId}/comments`, { content: '闯入' }, outsider.token)
    expect(res.status).toBe(403)
  })

  it('returns 404 for an unknown task', async () => {
    const { owner } = await setup()
    const res = await post('/api/tasks/nope/comments', { content: 'x' }, owner.token)
    expect(res.status).toBe(404)
  })
})

describe('GET /api/tasks/:tid/comments', () => {
  it('returns comments in chronological order with nicknames', async () => {
    const { owner, workspace, taskId } = await setup()

    const member = await registerUser({ nickname: '第二位' })
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, member.token)

    await post(`/api/tasks/${taskId}/comments`, { content: '第一条' }, owner.token)
    await post(`/api/tasks/${taskId}/comments`, { content: '第二条' }, member.token)

    const res = await get<{ comments: any[] }>(`/api/tasks/${taskId}/comments`, owner.token)

    expect(res.status).toBe(200)
    expect(res.body.comments).toHaveLength(2)
    expect(res.body.comments[0].content).toBe('第一条')
    expect(res.body.comments[0].author.nickname).toBe('评论者')
    expect(res.body.comments[1].content).toBe('第二条')
    expect(res.body.comments[1].author.nickname).toBe('第二位')
  })

  it('returns an empty array when there are no comments', async () => {
    const { owner, taskId } = await setup()
    const res = await get<{ comments: any[] }>(`/api/tasks/${taskId}/comments`, owner.token)
    expect(res.body.comments).toEqual([])
  })

  it('returns 403 for a non-member', async () => {
    const { taskId } = await setup()
    const outsider = await registerUser()

    const res = await get(`/api/tasks/${taskId}/comments`, outsider.token)
    expect(res.status).toBe(403)
  })
})

describe('DELETE /api/comments/:id', () => {
  it('lets the author delete their own comment', async () => {
    const { owner, taskId } = await setup()
    const created = await post(`/api/tasks/${taskId}/comments`, { content: '自删' }, owner.token)

    const res = await del(`/api/comments/${created.body.id}`, owner.token)
    expect(res.status).toBe(200)

    const list = await get<{ comments: any[] }>(`/api/tasks/${taskId}/comments`, owner.token)
    expect(list.body.comments).toHaveLength(0)
  })

  it('forbids a different member from deleting someone else\'s comment', async () => {
    const { owner, workspace, taskId } = await setup()
    const created = await post(`/api/tasks/${taskId}/comments`, { content: '别人的' }, owner.token)

    const member = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, member.token)

    const res = await del(`/api/comments/${created.body.id}`, member.token)
    expect(res.status).toBe(403)
  })

  it('lets a workspace admin moderate any comment', async () => {
    const { owner, workspace, taskId } = await setup()

    const member = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, member.token)
    const created = await post(`/api/tasks/${taskId}/comments`, { content: '待管理' }, member.token)

    const res = await del(`/api/comments/${created.body.id}`, owner.token)
    expect(res.status).toBe(200)
  })

  it('returns 404 for an unknown comment', async () => {
    const { owner } = await setup()
    const res = await del('/api/comments/nope', owner.token)
    expect(res.status).toBe(404)
  })
})
