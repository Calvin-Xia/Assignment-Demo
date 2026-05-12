import { app, BrowserWindow } from 'electron'
import * as path from 'path'
import Store from 'electron-store'
import { v4 as uuidv4 } from 'uuid'

import { registerWorkspaceHandlers } from './ipc/workspace'
import { registerMemberHandlers } from './ipc/member'
import { registerAssignmentHandlers } from './ipc/assignment'
import { registerTaskHandlers } from './ipc/task'
import { registerFileHandlers } from './ipc/files'

// 初始化 electron-store
const store = new Store<{
  deviceId: string
  nickname: string
}>()

// 获取或生成 deviceId
function getOrCreateDeviceId(): string {
  let deviceId = store.get('deviceId')
  if (!deviceId) {
    deviceId = uuidv4()
    store.set('deviceId', deviceId)
  }
  return deviceId
}

// 获取或设置昵称
function getOrSetNickname(nickname?: string): string {
  if (nickname) {
    store.set('nickname', nickname)
    return nickname
  }
  return store.get('nickname') || ''
}

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'hiddenInset',
    show: false,
  })

  // 加载页面
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// 注册 IPC 处理器
function registerIpcHandlers(): void {
  registerWorkspaceHandlers()
  registerMemberHandlers()
  registerAssignmentHandlers()
  registerTaskHandlers()
  registerFileHandlers()

  // 设备信息相关
  const { ipcMain } = require('electron')
  
  ipcMain.handle('app:getDeviceId', () => {
    return getOrCreateDeviceId()
  })

  ipcMain.handle('app:getNickname', () => {
    return getOrSetNickname()
  })

  ipcMain.handle('app:setNickname', (_event: Electron.IpcMainInvokeEvent, nickname: string) => {
    return getOrSetNickname(nickname)
  })
}

// 应用生命周期
app.whenReady().then(() => {
  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 阻止安全警告
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
