import { ipcMain } from 'electron'
import { eq, desc } from 'drizzle-orm'
import { getConnection } from '../db'
import { assignments, type NewAssignment, type Assignment } from '../db/schema'
import { v4 as uuidv4 } from 'uuid'
import { broadcastToRenderers } from './events'

export function registerAssignmentHandlers(): void {
  // 获取所有作业
  ipcMain.handle('assignment:getAll', async (): Promise<Assignment[]> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const result = await db.select().from(assignments).orderBy(desc(assignments.createdAt))
    return result as Assignment[]
  })

  // 获取单个作业详情
  ipcMain.handle('assignment:getById', async (_, id: string): Promise<Assignment | null> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const result = await db.select().from(assignments).where(eq(assignments.id, id)).limit(1)
    return (result[0] as Assignment) || null
  })

  // 创建作业
  ipcMain.handle('assignment:create', async (event, data: Omit<NewAssignment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Assignment> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const now = Math.floor(Date.now() / 1000)
    const newAssignment = {
      id: uuidv4(),
      ...data,
      createdAt: now,
      updatedAt: now,
    }

    await db.insert(assignments).values(newAssignment)
    broadcastToRenderers('assignment:created', newAssignment as Assignment, event.sender.id)
    return newAssignment as Assignment
  })

  // 更新作业
  ipcMain.handle('assignment:update', async (event, id: string, data: Partial<Omit<NewAssignment, 'id' | 'createdAt'>>): Promise<Assignment> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const now = Math.floor(Date.now() / 1000)
    await db.update(assignments)
      .set({ ...data, updatedAt: now })
      .where(eq(assignments.id, id))

    const result = await db.select().from(assignments).where(eq(assignments.id, id)).limit(1)
    const updated = result[0]

    if (!updated) throw new Error('Assignment not found')
    broadcastToRenderers('assignment:updated', updated as Assignment, event.sender.id)
    return updated as Assignment
  })

  // 删除作业
  ipcMain.handle('assignment:delete', async (event, id: string): Promise<void> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    await db.delete(assignments).where(eq(assignments.id, id))
    broadcastToRenderers('assignment:deleted', { id }, event.sender.id)
  })

  // 归档作业
  ipcMain.handle('assignment:archive', async (event, id: string): Promise<Assignment> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const now = Math.floor(Date.now() / 1000)
    await db.update(assignments)
      .set({ isArchived: true, updatedAt: now })
      .where(eq(assignments.id, id))

    const result = await db.select().from(assignments).where(eq(assignments.id, id)).limit(1)
    const updated = result[0]

    if (!updated) throw new Error('Assignment not found')
    broadcastToRenderers('assignment:updated', updated as Assignment, event.sender.id)
    return updated as Assignment
  })
}
