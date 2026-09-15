import { describe, it, expect } from 'vitest'
import { del, get, post, registerUser, createWorkspace } from './helpers'

describe('POST /api/workspaces', () => {
  it('creates a workspace with a 6-character invite code', async () => {
    const { token } = await registerUser()

    const res = await post('/api/workspaces', { name: '软件工程课程设计' }, token)

    expect(res.status).toBe(201)
    expect(res.body.id).toBeTruthy()
    expect(res.body.name).toBe('软件工程课程设计')
    expect(res.body.inviteCode).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)
    expect(res.body.role).toBe('admin')
    expect(res.body.memberCount).toBe(1)
  })

  it('excludes visually ambiguous characters from invite codes', async () => {
    const { token } = await registerUser()

    for (let i = 0; i < 8; i++) {
      const res = await post('/api/workspaces', { name: `空间${i}` }, token)
      expect(res.body.inviteCode).not.toMatch(/[IO01]/)
    }
  })

  it('requires authentication', async () => {
    const res = await post('/api/workspaces', { name: 'x' })
    expect(res.status).toBe(401)
  })

  it('rejects a missing name', async () => {
    const { token } = await registerUser()
    const res = await post('/api/workspaces', {}, token)
    expect(res.status).toBe(400)
  })

  it('rejects an empty name', async () => {
    const { token } = await registerUser()
    const res = await post('/api/workspaces', { name: '   ' }, token)
    expect(res.status).toBe(400)
  })

  it('rejects a name longer than 50 characters', async () => {
    const { token } = await registerUser()
    const res = await post('/api/workspaces', { name: 'a'.repeat(51) }, token)
    expect(res.status).toBe(400)
  })
})

describe('POST /api/workspaces/join', () => {
  it('joins with a valid invite code', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token, '加入测试')

    const joiner = await registerUser()
    const res = await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    expect(res.status).toBe(200)
    expect(res.body.id).toBe(workspace.id)
    expect(res.body.role).toBe('member')
    expect(res.body.memberCount).toBe(2)
  })

  it('accepts a lowercase invite code', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const joiner = await registerUser()
    const res = await post(
      '/api/workspaces/join',
      { inviteCode: workspace.inviteCode.toLowerCase() },
      joiner.token
    )

    expect(res.status).toBe(200)
  })

  it('accepts the legacy snake_case invite_code field', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const joiner = await registerUser()
    const res = await post('/api/workspaces/join', { invite_code: workspace.inviteCode }, joiner.token)

    expect(res.status).toBe(200)
  })

  it('returns 404 for an unknown invite code', async () => {
    const { token } = await registerUser()
    const res = await post('/api/workspaces/join', { inviteCode: 'ZZZZZZ' }, token)
    expect(res.status).toBe(404)
  })

  it('returns 400 for a malformed invite code', async () => {
    const { token } = await registerUser()

    const tooShort = await post('/api/workspaces/join', { inviteCode: 'ABC' }, token)
    expect(tooShort.status).toBe(400)

    // I and O are not in the alphabet
    const badChars = await post('/api/workspaces/join', { inviteCode: 'IIIIII' }, token)
    expect(badChars.status).toBe(400)
  })

  it('returns 409 when already a member', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const again = await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, owner.token)
    expect(again.status).toBe(409)
  })

  it('requires authentication', async () => {
    const res = await post('/api/workspaces/join', { inviteCode: 'ABCDEF' })
    expect(res.status).toBe(401)
  })
})

describe('GET /api/workspaces', () => {
  it('lists only workspaces the caller belongs to', async () => {
    const alice = await registerUser()
    const bob = await registerUser()

    const aliceWorkspace = await createWorkspace(alice.token, 'Alice 的空间')
    await createWorkspace(bob.token, 'Bob 的空间')

    const res = await get<{ workspaces: any[] }>('/api/workspaces', alice.token)

    expect(res.status).toBe(200)
    expect(res.body.workspaces).toHaveLength(1)
    expect(res.body.workspaces[0].id).toBe(aliceWorkspace.id)
    expect(res.body.workspaces[0].role).toBe('admin')
    expect(res.body.workspaces[0].memberCount).toBe(1)
  })

  it('includes joined workspaces with the member role', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token, '共享空间')

    const joiner = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const res = await get<{ workspaces: any[] }>('/api/workspaces', joiner.token)

    expect(res.body.workspaces).toHaveLength(1)
    expect(res.body.workspaces[0].role).toBe('member')
    expect(res.body.workspaces[0].memberCount).toBe(2)
  })

  it('returns an empty list for a user with no workspaces', async () => {
    const { token } = await registerUser()
    const res = await get<{ workspaces: any[] }>('/api/workspaces', token)
    expect(res.status).toBe(200)
    expect(res.body.workspaces).toEqual([])
  })
})

describe('GET /api/workspaces/:id', () => {
  it('returns details for a member', async () => {
    const { token } = await registerUser()
    const workspace = await createWorkspace(token, '详情空间')

    const res = await get(`/api/workspaces/${workspace.id}`, token)

    expect(res.status).toBe(200)
    expect(res.body.name).toBe('详情空间')
    expect(res.body.role).toBe('admin')
    expect(res.body.memberCount).toBe(1)
  })

  it('returns 403 for a non-member', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const outsider = await registerUser()
    const res = await get(`/api/workspaces/${workspace.id}`, outsider.token)

    expect(res.status).toBe(403)
  })

  it('returns 404 for an unknown workspace', async () => {
    const { token } = await registerUser()
    const res = await get('/api/workspaces/does-not-exist', token)
    expect(res.status).toBe(404)
  })
})

describe('GET /api/workspaces/:id/members', () => {
  it('lists members with admins first, then by join time (stable within a second)', async () => {
    const owner = await registerUser({ nickname: '组长' })
    const workspace = await createWorkspace(owner.token)

    const joiner = await registerUser({ nickname: '组员' })
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const res = await get<{ members: any[] }>(`/api/workspaces/${workspace.id}/members`, owner.token)

    expect(res.status).toBe(200)
    expect(res.body.members).toHaveLength(2)
    expect(res.body.members[0].nickname).toBe('组长')
    expect(res.body.members[0].role).toBe('admin')
    expect(res.body.members[1].nickname).toBe('组员')
    expect(res.body.members[1].role).toBe('member')

    // Ordering must be stable across repeated reads even though both members
    // joined within the same second.
    const repeat = await get<{ members: any[] }>(`/api/workspaces/${workspace.id}/members`, owner.token)
    expect(repeat.body.members.map((m) => m.id)).toEqual(res.body.members.map((m) => m.id))
  })

  it('returns 403 for a non-member', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const outsider = await registerUser()
    const res = await get(`/api/workspaces/${workspace.id}/members`, outsider.token)

    expect(res.status).toBe(403)
  })
})

describe('POST /api/workspaces/:id/invite/regenerate', () => {
  it('lets an admin rotate the invite code', async () => {
    const { token } = await registerUser()
    const workspace = await createWorkspace(token)

    const res = await post(`/api/workspaces/${workspace.id}/invite/regenerate`, {}, token)

    expect(res.status).toBe(200)
    expect(res.body.inviteCode).not.toBe(workspace.inviteCode)

    // The old code no longer works.
    const joiner = await registerUser()
    const stale = await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)
    expect(stale.status).toBe(404)
  })

  it('forbids a non-admin member', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const joiner = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const res = await post(`/api/workspaces/${workspace.id}/invite/regenerate`, {}, joiner.token)
    expect(res.status).toBe(403)
  })
})

describe('DELETE /api/workspaces/:id/members/:memberId', () => {
  it('lets an admin remove another member', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const joiner = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const members = await get<{ members: any[] }>(`/api/workspaces/${workspace.id}/members`, owner.token)
    const target = members.body.members.find((m) => m.role === 'member')

    const res = await del(`/api/workspaces/${workspace.id}/members/${target.id}`, owner.token)
    expect(res.status).toBe(200)

    const after = await get<{ members: any[] }>(`/api/workspaces/${workspace.id}/members`, owner.token)
    expect(after.body.members).toHaveLength(1)
  })

  it('refuses to let an admin remove themselves', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const members = await get<{ members: any[] }>(`/api/workspaces/${workspace.id}/members`, owner.token)
    const self = members.body.members[0]

    const res = await del(`/api/workspaces/${workspace.id}/members/${self.id}`, owner.token)
    expect(res.status).toBe(400)
  })

  it('forbids a non-admin', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const joiner = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const members = await get<{ members: any[] }>(`/api/workspaces/${workspace.id}/members`, owner.token)
    const admin = members.body.members.find((m) => m.role === 'admin')

    const res = await del(`/api/workspaces/${workspace.id}/members/${admin.id}`, joiner.token)
    expect(res.status).toBe(403)
  })
})

describe('DELETE /api/workspaces/:id', () => {
  it('lets an admin delete the workspace', async () => {
    const { token } = await registerUser()
    const workspace = await createWorkspace(token)

    const res = await del(`/api/workspaces/${workspace.id}`, token)
    expect(res.status).toBe(200)

    expect((await get(`/api/workspaces/${workspace.id}`, token)).status).toBe(404)
    expect((await get('/api/workspaces', token)).body.workspaces).toEqual([])
  })

  it('forbids a non-admin member', async () => {
    const owner = await registerUser()
    const workspace = await createWorkspace(owner.token)

    const joiner = await registerUser()
    await post('/api/workspaces/join', { inviteCode: workspace.inviteCode }, joiner.token)

    const res = await del(`/api/workspaces/${workspace.id}`, joiner.token)
    expect(res.status).toBe(403)
  })
})
