import { app, BrowserWindow } from 'electron'
import * as path from 'path'
import Store from 'electron-store'
import { v4 as uuidv4 } from 'uuid'

import { registerWorkspaceHandlers } from './ipc/workspace'
import { registerMemberHandlers } from './ipc/member'
import { registerAssignmentHandlers } from './ipc/assignment'
import { registerTaskHandlers } from './ipc/task'
import { registerFileHandlers } from './ipc/files'
import { APP_ORIGIN, registerAppProtocol, registerAppScheme } from './protocol'

// 必须在 app ready 之前注册，否则自定义协议不会生效
registerAppScheme()

// 初始化 electron-store
const store = new Store<{
  deviceId: string
  nickname: string
  apiBaseUrl: string
}>()

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8787'

/**
 * 桌面外壳现在是 Web 应用的瘦客户端：渲染层通过 HTTP 调用 Worker API，
 * 不再使用 IPC 访问本地 SQLite。API 地址的解析优先级：
 *   API_BASE_URL 环境变量 → electron-store 中的设置 → 本地默认值
 * 该值通过 webPreferences.additionalArguments 传给 preload，
 * 因此打包后也能在运行时切换环境而无需重新构建渲染层。
 */
function resolveApiBaseUrl(): string {
  const fromEnv = process.env.API_BASE_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/+$/, '')

  const stored = store.get('apiBaseUrl')
  if (stored) return stored.replace(/\/+$/, '')

  return DEFAULT_API_BASE_URL
}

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
  const apiBaseUrl = resolveApiBaseUrl()

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // preload 从 process.argv 读取，同步暴露给渲染层
      additionalArguments: [`--api-base-url=${apiBaseUrl}`],
    },
    titleBarStyle: 'hiddenInset',
    show: false,
  })

  // 加载页面
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    // 走 app:// 协议而非 file://：ES module 无法从 file://（origin 为 null）加载
    mainWindow.loadURL(`${APP_ORIGIN}/index.html`)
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

  ipcMain.handle('app:getApiBaseUrl', () => resolveApiBaseUrl())

  ipcMain.handle('app:setApiBaseUrl', (_event: Electron.IpcMainInvokeEvent, url: string) => {
    const normalized = String(url).trim().replace(/\/+$/, '')
    store.set('apiBaseUrl', normalized)
    return normalized
  })
}

// 应用生命周期
app.whenReady().then(() => {
  registerAppProtocol(path.join(__dirname, '..', 'dist'))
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
