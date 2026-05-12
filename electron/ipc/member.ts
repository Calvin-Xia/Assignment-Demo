import { ipcMain } from 'electron'
import { eq, asc } from 'drizzle-orm'
import { getConnection } from '../db'
import { members, type NewMember, type Member } from '../db/schema'
import { v4 as uuidv4 } from 'uuid'
import { broadcastToRenderers } from './events'

export function registerMemberHandlers(): void {
  // 获取或创建成员
  ipcMain.handle('member:getOrCreate', async (_, deviceId: string, nickname: string): Promise<Member> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    // 先查找是否已存在
    const existingResult = await db.select().from(members).where(eq(members.deviceId, deviceId)).limit(1)
    const existing = existingResult[0] as Member | undefined

    if (existing) {
      // 更新昵称
      if (existing.nickname !== nickname) {
        await db.update(members)
          .set({ nickname })
          .where(eq(members.id, existing.id))
        existing.nickname = nickname
      }
      return existing
    }

    // 创建新成员
    const newMember = {
      id: uuidv4(),
      deviceId,
      nickname,
      avatar: null,
    }

    await db.insert(members).values(newMember)
    return newMember as Member
  })

  // 获取成员信息
  ipcMain.handle('member:getByDeviceId', async (_, deviceId: string): Promise<Member | null> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const result = await db.select().from(members).where(eq(members.deviceId, deviceId)).limit(1)
    return (result[0] as Member) || null
  })

  // 获取所有成员
  ipcMain.handle('member:getAll', async (): Promise<Member[]> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    const result = await db.select().from(members).orderBy(asc(members.joinedAt))
    return result as Member[]
  })

  // 更新成员信息
  ipcMain.handle('member:update', async (event, id: string, data: Partial<Pick<Member, 'nickname' | 'avatar'>>): Promise<Member> => {
    const db = getConnection()
    if (!db) throw new Error('Database not connected')

    await db.update(members)
      .set(data)
      .where(eq(members.id, id))

    const result = await db.select().from(members).where(eq(members.id, id)).limit(1)
    const updated = result[0]

    if (!updated) throw new Error('Member not found')
    broadcastToRenderers('member:updated', updated as Member, event.sender.id)
    return updated as Member
  })
}
