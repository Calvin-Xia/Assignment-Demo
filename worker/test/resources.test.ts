import { describe, it, expect } from 'vitest'
import { del, download, get, post, registerUser, createWorkspace, upload } from './helpers'

async function setup() {
  const owner = await registerUser({ nickname: '上传者' })
  const workspace = await createWorkspace(owner.token, '资源空间')
  const assignment = await post(
    `/api/workspaces/${workspace.id}/assignments`,
    { title: '资源作业' },
    owner.token
  )
  const task = await post(
    `/api/assignments/${assignment.body.id}/tasks`,
    { title: '资源任务' },
    owner.token
  )
  return { owner, workspace, taskId: task.body.id as string }
}

function fileForm(name: string, content: string | Uint8Array, type = 'text/plain') {
  const form = new FormData()
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content
  form.set('file', new File([bytes], name, { type }))
  return form
}

describe('POST /api/tasks/:tid/resources (link)', () => {
  it('creates a link resource', async () => {
    const { owner, taskId } = await setup()

    const res = await post(
      `/api/tasks/${taskId}/resources`,
      { name: '设计稿', url: 'https://example.com/design' },
      owner.token
    )

    expect(res.status).toBe(201)
    expect(res.body.name).toBe('设计稿')
    expect(res.body.type).toBe('link')
    expect(res.body.url).toBe('https://example.com/design')
    expect(res.body.downloadUrl).toBe('https://example.com/design')
  })

  it('rejects a url without an http(s) scheme', async () => {
    const { owner, taskId } = await setup()

    const res = await post(
      `/api/tasks/${taskId}/resources`,
      { name: '危险', url: 'javascript:alert(1)' },
      owner.token
    )

    expect(res.status).toBe(400)
  })

  it('rejects a missing name or url', async () => {
    const { owner, taskId } = await setup()

    expect((await post(`/api/tasks/${taskId}/resources`, { url: 'https://a.com' }, owner.token)).status).toBe(400)
    expect((await post(`/api/tasks/${taskId}/resources`, { name: 'x' }, owner.token)).status).toBe(400)
  })

  it('returns 403 for a non-member', async () => {
    const { taskId } = await setup()
    const outsider = await registerUser()

    const res = await post(
      `/api/tasks/${taskId}/resources`,
      { name: 'x', url: 'https://a.com' },
      outsider.token
    )
    expect(res.status).toBe(403)
  })
})

describe('POST /api/tasks/:tid/resources (file upload)', () => {
  it('uploads a file to R2 and records metadata', async () => {
    const { owner, taskId } = await setup()

    const res = await upload(
      `/api/tasks/${taskId}/resources`,
      fileForm('notes.txt', 'hello world', 'text/plain'),
      owner.token
    )

    expect(res.status).toBe(201)
    expect(res.body.name).toBe('notes.txt')
    expect(res.body.type).toBe('file')
    expect(res.body.fileSize).toBe(11)
    expect(res.body.mimeType).toBe('text/plain')
    expect(res.body.downloadUrl).toBe(`/api/resources/${res.body.id}/download`)
    // The internal R2 key must not leak to clients.
    expect(res.body.fileKey).toBeUndefined()
  })

  it('rejects an empty file', async () => {
    const { owner, taskId } = await setup()

    const res = await upload(
      `/api/tasks/${taskId}/resources`,
      fileForm('empty.txt', new Uint8Array(0)),
      owner.token
    )
    expect(res.status).toBe(400)
  })

  it('rejects a request with no file part', async () => {
    const { owner, taskId } = await setup()

    const form = new FormData()
    form.set('notAFile', 'value')

    const res = await upload(`/api/tasks/${taskId}/resources`, form, owner.token)
    expect(res.status).toBe(400)
  })

  it('returns 403 for a non-member', async () => {
    const { taskId } = await setup()
    const outsider = await registerUser()

    const res = await upload(
      `/api/tasks/${taskId}/resources`,
      fileForm('x.txt', 'x'),
      outsider.token
    )
    expect(res.status).toBe(403)
  })
})

describe('GET /api/resources/:id/download', () => {
  it('streams the uploaded bytes back intact', async () => {
    const { owner, taskId } = await setup()

    const created = await upload(
      `/api/tasks/${taskId}/resources`,
      fileForm('report.txt', 'round-trip payload', 'text/plain'),
      owner.token
    )

    const res = await download(`/api/resources/${created.body.id}/download`, owner.token)

    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('text/plain')
    expect(await res.text()).toBe('round-trip payload')
  })

  it('encodes non-ASCII filenames in Content-Disposition', async () => {
    const { owner, taskId } = await setup()

    const created = await upload(
      `/api/tasks/${taskId}/resources`,
      fileForm('报告.txt', '中文内容'),
      owner.token
    )

    const res = await download(`/api/resources/${created.body.id}/download`, owner.token)

    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Disposition')).toContain("filename*=UTF-8''")
    expect(await res.text()).toBe('中文内容')
  })

  it('rejects a link resource', async () => {
    const { owner, taskId } = await setup()
    const link = await post(
      `/api/tasks/${taskId}/resources`,
      { name: '链接', url: 'https://example.com' },
      owner.token
    )

    const res = await download(`/api/resources/${link.body.id}/download`, owner.token)
    expect(res.status).toBe(400)
  })

  it('returns 403 for a non-member', async () => {
    const { owner, taskId } = await setup()
    const created = await upload(`/api/tasks/${taskId}/resources`, fileForm('x.txt', 'x'), owner.token)

    const outsider = await registerUser()
    const res = await download(`/api/resources/${created.body.id}/download`, outsider.token)

    expect(res.status).toBe(403)
  })

  it('returns 404 for an unknown resource', async () => {
    const { owner } = await setup()
    const res = await download('/api/resources/nope/download', owner.token)
    expect(res.status).toBe(404)
  })
})

describe('GET /api/tasks/:tid/resources', () => {
  it('lists links and files together', async () => {
    const { owner, taskId } = await setup()

    await post(`/api/tasks/${taskId}/resources`, { name: '链接', url: 'https://a.com' }, owner.token)
    await upload(`/api/tasks/${taskId}/resources`, fileForm('f.txt', 'data'), owner.token)

    const res = await get<{ resources: any[] }>(`/api/tasks/${taskId}/resources`, owner.token)

    expect(res.status).toBe(200)
    expect(res.body.resources).toHaveLength(2)
    expect(res.body.resources.map((r) => r.type).sort()).toEqual(['file', 'link'])
  })

  it('returns an empty array when there are no resources', async () => {
    const { owner, taskId } = await setup()
    const res = await get<{ resources: any[] }>(`/api/tasks/${taskId}/resources`, owner.token)
    expect(res.body.resources).toEqual([])
  })
})

describe('DELETE /api/resources/:id', () => {
  it('deletes a file resource and removes the R2 object', async () => {
    const { owner, taskId } = await setup()

    const created = await upload(`/api/tasks/${taskId}/resources`, fileForm('gone.txt', 'bye'), owner.token)

    const res = await del(`/api/resources/${created.body.id}`, owner.token)
    expect(res.status).toBe(200)

    expect((await download(`/api/resources/${created.body.id}/download`, owner.token)).status).toBe(404)

    const list = await get<{ resources: any[] }>(`/api/tasks/${taskId}/resources`, owner.token)
    expect(list.body.resources).toHaveLength(0)
  })

  it('deletes a link resource', async () => {
    const { owner, taskId } = await setup()
    const created = await post(
      `/api/tasks/${taskId}/resources`,
      { name: '链接', url: 'https://a.com' },
      owner.token
    )

    expect((await del(`/api/resources/${created.body.id}`, owner.token)).status).toBe(200)
  })

  it('returns 403 for a non-member', async () => {
    const { owner, taskId } = await setup()
    const created = await post(
      `/api/tasks/${taskId}/resources`,
      { name: '链接', url: 'https://a.com' },
      owner.token
    )

    const outsider = await registerUser()
    expect((await del(`/api/resources/${created.body.id}`, outsider.token)).status).toBe(403)
  })

  it('returns 404 for an unknown resource', async () => {
    const { owner } = await setup()
    expect((await del('/api/resources/nope', owner.token)).status).toBe(404)
  })
})
