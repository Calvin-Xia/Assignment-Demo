import { ipcMain, dialog } from 'electron'
import { connectDatabase, getCurrentDbPath, closeConnection } from '../db'
import * as path from 'path'
import * as fs from 'fs'

export function registerWorkspaceHandlers(): void {
  // 创建新的 workspace
  ipcMain.handle('workspace:create', async (_, filePath: string): Promise<string> => {
    // 确保文件后缀是 .db
    let dbPath = filePath
    if (!dbPath.endsWith('.db')) {
      dbPath = `${dbPath}.db`
    }

    // 如果文件已存在，先删除
    if (fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath)
    }

    // 连接数据库（会自动创建表）
    connectDatabase(dbPath)
    return dbPath
  })

  // 打开 workspace
  ipcMain.handle('workspace:open', async (_, filePath: string): Promise<string> => {
    if (!fs.existsSync(filePath)) {
      throw new Error('Workspace file not found')
    }

    connectDatabase(filePath)
    return filePath
  })

  // 关闭当前 workspace
  ipcMain.handle('workspace:close', async (): Promise<void> => {
    closeConnection()
  })

  // 获取当前 workspace 路径
  ipcMain.handle('workspace:getCurrent', async (): Promise<string | null> => {
    return getCurrentDbPath()
  })

  // 显示保存对话框
  ipcMain.handle('dialog:showSaveDialog', async (_, defaultPath?: string): Promise<string | null> => {
    const result = await dialog.showSaveDialog({
      defaultPath: defaultPath || 'workspace.db',
      filters: [
        { name: 'Database Files', extensions: ['db'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['createDirectory'],
    })

    if (result.canceled || !result.filePath) {
      return null
    }

    return result.filePath
  })

  // 显示打开对话框
  ipcMain.handle('dialog:showOpenDialog', async (): Promise<string | null> => {
    const result = await dialog.showOpenDialog({
      filters: [
        { name: 'Database Files', extensions: ['db'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['openFile'],
    })

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    return result.filePaths[0]
  })

  // 获取最近的 workspaces（从本地存储读取）
  ipcMain.handle('workspace:getRecent', async (): Promise<string[]> => {
    // 这里返回空数组，实际存储在 renderer 的 localStorage 中
    return []
  })
}
