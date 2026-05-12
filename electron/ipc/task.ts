import { ipcMain } from 'electron'
import { eq, and, asc, desc } from 'drizzle-orm'
import { getConnection } from '../db'
import { tasks, resources, comments, type NewTask, type Task, type NewResource, type Resource, type NewComment, type Comment } from '../db/schema'
import { v4 as uuidv4 } from 'uuid'
import { broadcastToRenderers } from './events'

export function registerTaskHandlers(): void {
  // 获取作业下的所有任务
  ipcMain.handle('task:getByAssignment', async (_, assignmentId: string): Promise<Task[]> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const result = await db.select().from(tasks)
      .where(eq(tasks.assignmentId, assignmentId))
      .orderBy(asc(tasks.order))
    return result as Task[]
  })

  // 获取任务详情（包含资源和评论）
  ipcMain.handle('task:getById', async (_, id: string): Promise<{ task: Task; resources: Resource[]; comments: Comment[] } | null> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const taskResult = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1)
    const task = taskResult[0] as Task | undefined

    if (!task) return null

    const taskResources = await db.select().from(resources).where(eq(resources.taskId, id))
    const taskComments = await db.select().from(comments)
      .where(eq(comments.taskId, id))
      .orderBy(asc(comments.createdAt))

    return { task, resources: taskResources as Resource[], comments: taskComments as Comment[] }
  })

  // 创建任务
  ipcMain.handle('task:create', async (event, data: Omit<NewTask, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const existingTasks = await db.select().from(tasks)
      .where(eq(tasks.assignmentId, data.assignmentId))
      .orderBy(desc(tasks.order))
      .limit(1)
    const maxOrder = (existingTasks[0] as Task | undefined)?.order ?? 0

    const now = Math.floor(Date.now() / 1000)
    const newTask = {
      id: uuidv4(),
      ...data,
      order: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
    }

    await db.insert(tasks).values(newTask)
    broadcastToRenderers('task:created', newTask as Task, event.sender.id)
    return newTask as Task
  })

  // 更新任务
  ipcMain.handle('task:update', async (event, id: string, data: Partial<Omit<NewTask, 'id' | 'createdAt'>>): Promise<Task> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const now = Math.floor(Date.now() / 1000)
    await db.update(tasks)
      .set({ ...data, updatedAt: now })
      .where(eq(tasks.id, id))

    const result = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1)
    const updated = result[0]

    if (!updated) throw new Error('Task not found')
    broadcastToRenderers('task:updated', updated as Task, event.sender.id)
    return updated as Task
  })

  // 更新任务状态
  ipcMain.handle('task:updateStatus', async (event, id: string, status: string): Promise<Task> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const now = Math.floor(Date.now() / 1000)
    await db.update(tasks)
      .set({ status, updatedAt: now })
      .where(eq(tasks.id, id))

    const result = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1)
    const updated = result[0]

    if (!updated) throw new Error('Task not found')
    broadcastToRenderers('task:updated', updated as Task, event.sender.id)
    return updated as Task
  })

  // 移动任务到指定状态并更新顺序
  ipcMain.handle('task:move', async (_, id: string, status: string, order?: number): Promise<Task> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const now = Math.floor(Date.now() / 1000)
    const updateData: any = { status, updatedAt: now }
    
    if (order !== undefined) {
      updateData.order = order
    }

    await db.update(tasks)
      .set(updateData)
      .where(eq(tasks.id, id))

    const result = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1)
    const updated = result[0]

    if (!updated) throw new Error('Task not found')
    return updated as Task
  })

  // 删除任务
  ipcMain.handle('task:delete', async (event, id: string): Promise<void> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const taskResult = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1)
    const task = taskResult[0] as Task | undefined

    await db.delete(tasks).where(eq(tasks.id, id))

    if (task) {
      broadcastToRenderers('task:deleted', { id, assignmentId: task.assignmentId }, event.sender.id)
    }
  })

  // 重新排序任务
  ipcMain.handle('task:reorder', async (_, assignmentId: string, taskOrders: { id: string; order: number }[]): Promise<void> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    for (const { id, order } of taskOrders) {
      await db.update(tasks)
        .set({ order })
        .where(and(eq(tasks.id, id), eq(tasks.assignmentId, assignmentId)))
    }
  })

  // ===== 资源相关 =====

  // 添加资源
  ipcMain.handle('resource:create', async (_, data: Omit<NewResource, 'id' | 'createdAt'>): Promise<Resource> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const newResource = {
      id: uuidv4(),
      ...data,
      createdAt: Math.floor(Date.now() / 1000),
    }

    await db.insert(resources).values(newResource)
    return newResource as Resource
  })

  // 删除资源
  ipcMain.handle('resource:delete', async (_, id: string): Promise<void> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    await db.delete(resources).where(eq(resources.id, id))
  })

  // ===== 评论相关 =====

  // 添加评论
  ipcMain.handle('comment:create', async (_, data: Omit<NewComment, 'id' | 'createdAt'>): Promise<Comment> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const newComment = {
      id: uuidv4(),
      ...data,
      createdAt: Math.floor(Date.now() / 1000),
    }

    await db.insert(comments).values(newComment)
    return newComment as Comment
  })

  // 删除评论
  ipcMain.handle('comment:delete', async (_, id: string): Promise<void> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    await db.delete(comments).where(eq(comments.id, id))
  })
}
