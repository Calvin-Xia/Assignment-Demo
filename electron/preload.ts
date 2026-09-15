import { contextBridge, ipcRenderer } from 'electron'
import type { Member, Assignment, Task, Resource, Comment } from './db/schema'
import type { FileSelectResult, FileUploadResult } from './ipc/files'
import type { AppEvent } from './ipc/events'

// API 类型定义
export interface ElectronAPI {
  // App 信息
  getDeviceId: () => Promise<string>
  getNickname: () => Promise<string>
  setNickname: (nickname: string) => Promise<string>
  getApiBaseUrl: () => Promise<string>
  setApiBaseUrl: (url: string) => Promise<string>

  // Workspace
  createWorkspace: (filePath: string) => Promise<string>
  openWorkspace: (filePath: string) => Promise<string>
  closeWorkspace: () => Promise<void>
  getCurrentWorkspace: () => Promise<string | null>
  getRecentWorkspaces: () => Promise<string[]>

  // Dialog
  showSaveDialog: (defaultPath?: string) => Promise<string | null>
  showOpenDialog: () => Promise<string | null>

  // Member
  getOrCreateMember: (deviceId: string, nickname: string) => Promise<Member>
  getMemberByDeviceId: (deviceId: string) => Promise<Member | null>
  getAllMembers: () => Promise<Member[]>
  updateMember: (id: string, data: Partial<Pick<Member, 'nickname' | 'avatar'>>) => Promise<Member>

  // Assignment
  getAllAssignments: () => Promise<Assignment[]>
  getAssignmentById: (id: string) => Promise<Assignment | null>
  createAssignment: (data: Omit<Assignment, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Assignment>
  updateAssignment: (id: string, data: Partial<Omit<Assignment, 'id' | 'createdAt'>>) => Promise<Assignment>
  deleteAssignment: (id: string) => Promise<void>
  archiveAssignment: (id: string) => Promise<Assignment>

  // Task
  getTasksByAssignment: (assignmentId: string) => Promise<Task[]>
  getTaskById: (id: string) => Promise<{ task: Task; resources: Resource[]; comments: Comment[] } | null>
  createTask: (data: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Task>
  updateTask: (id: string, data: Partial<Omit<Task, 'id' | 'createdAt'>>) => Promise<Task>
  updateTaskStatus: (id: string, status: string) => Promise<Task>
  moveTask: (id: string, status: string, order?: number) => Promise<Task>
  deleteTask: (id: string) => Promise<void>
  reorderTasks: (assignmentId: string, taskOrders: { id: string; order: number }[]) => Promise<void>

  // Resource
  createResource: (data: Omit<Resource, 'id' | 'createdAt'>) => Promise<Resource>
  deleteResource: (id: string) => Promise<void>

  // Comment
  createComment: (data: Omit<Comment, 'id' | 'createdAt'>) => Promise<Comment>
  deleteComment: (id: string) => Promise<void>

  // File
  selectFile: () => Promise<FileSelectResult | null>
  uploadFile: (taskId: string, sourcePath: string) => Promise<FileUploadResult>
  deleteFile: (relativePath: string) => Promise<void>
  getFileUrl: (relativePath: string) => Promise<string>

  // Events
  onEvent: (callback: (event: AppEvent) => void) => () => void
}

// 桌面外壳通过 additionalArguments 传入 API 地址，这里同步暴露给渲染层，
// 使渲染层无需重新构建即可指向不同环境的 Worker。
function readApiBaseUrlFromArgv(): string | undefined {
  const prefix = '--api-base-url='
  const arg = process.argv.find((value) => value.startsWith(prefix))
  return arg ? arg.slice(prefix.length) : undefined
}

const apiBaseUrl = readApiBaseUrlFromArgv()
if (apiBaseUrl) {
  contextBridge.exposeInMainWorld('__API_BASE_URL__', apiBaseUrl)
}

// 暴露 API 到 window
contextBridge.exposeInMainWorld('api', {
  // App 信息
  getDeviceId: () => ipcRenderer.invoke('app:getDeviceId'),
  getNickname: () => ipcRenderer.invoke('app:getNickname'),
  setNickname: (nickname: string) => ipcRenderer.invoke('app:setNickname', nickname),
  getApiBaseUrl: () => ipcRenderer.invoke('app:getApiBaseUrl'),
  setApiBaseUrl: (url: string) => ipcRenderer.invoke('app:setApiBaseUrl', url),

  // Workspace
  createWorkspace: (filePath: string) => ipcRenderer.invoke('workspace:create', filePath),
  openWorkspace: (filePath: string) => ipcRenderer.invoke('workspace:open', filePath),
  closeWorkspace: () => ipcRenderer.invoke('workspace:close'),
  getCurrentWorkspace: () => ipcRenderer.invoke('workspace:getCurrent'),
  getRecentWorkspaces: () => ipcRenderer.invoke('workspace:getRecent'),

  // Dialog
  showSaveDialog: (defaultPath?: string) => ipcRenderer.invoke('dialog:showSaveDialog', defaultPath),
  showOpenDialog: () => ipcRenderer.invoke('dialog:showOpenDialog'),

  // Member
  getOrCreateMember: (deviceId: string, nickname: string) => ipcRenderer.invoke('member:getOrCreate', deviceId, nickname),
  getMemberByDeviceId: (deviceId: string) => ipcRenderer.invoke('member:getByDeviceId', deviceId),
  getAllMembers: () => ipcRenderer.invoke('member:getAll'),
  updateMember: (id: string, data: Partial<Pick<Member, 'nickname' | 'avatar'>>) => ipcRenderer.invoke('member:update', id, data),

  // Assignment
  getAllAssignments: () => ipcRenderer.invoke('assignment:getAll'),
  getAssignmentById: (id: string) => ipcRenderer.invoke('assignment:getById', id),
  createAssignment: (data: Omit<Assignment, 'id' | 'createdAt' | 'updatedAt'>) => ipcRenderer.invoke('assignment:create', data),
  updateAssignment: (id: string, data: Partial<Omit<Assignment, 'id' | 'createdAt'>>) => ipcRenderer.invoke('assignment:update', id, data),
  deleteAssignment: (id: string) => ipcRenderer.invoke('assignment:delete', id),
  archiveAssignment: (id: string) => ipcRenderer.invoke('assignment:archive', id),

  // Task
  getTasksByAssignment: (assignmentId: string) => ipcRenderer.invoke('task:getByAssignment', assignmentId),
  getTaskById: (id: string) => ipcRenderer.invoke('task:getById', id),
  createTask: (data: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => ipcRenderer.invoke('task:create', data),
  updateTask: (id: string, data: Partial<Omit<Task, 'id' | 'createdAt'>>) => ipcRenderer.invoke('task:update', id, data),
  updateTaskStatus: (id: string, status: string) => ipcRenderer.invoke('task:updateStatus', id, status),
  moveTask: (id: string, status: string, order?: number) => ipcRenderer.invoke('task:move', id, status, order),
  deleteTask: (id: string) => ipcRenderer.invoke('task:delete', id),
  reorderTasks: (assignmentId: string, taskOrders: { id: string; order: number }[]) => ipcRenderer.invoke('task:reorder', assignmentId, taskOrders),

  // Resource
  createResource: (data: Omit<Resource, 'id' | 'createdAt'>) => ipcRenderer.invoke('resource:create', data),
  deleteResource: (id: string) => ipcRenderer.invoke('resource:delete', id),

  // Comment
  createComment: (data: Omit<Comment, 'id' | 'createdAt'>) => ipcRenderer.invoke('comment:create', data),
  deleteComment: (id: string) => ipcRenderer.invoke('comment:delete', id),

  // File
  selectFile: () => ipcRenderer.invoke('dialog:selectFile'),
  uploadFile: (taskId: string, sourcePath: string) => ipcRenderer.invoke('files:upload', taskId, sourcePath),
  deleteFile: (relativePath: string) => ipcRenderer.invoke('files:delete', relativePath),
  getFileUrl: (relativePath: string) => ipcRenderer.invoke('files:getUrl', relativePath),

  // Events
  onEvent: (callback: (event: AppEvent) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: AppEvent) => callback(data)
    ipcRenderer.on('app:event', handler)
    return () => {
      ipcRenderer.removeListener('app:event', handler)
    }
  },
} as ElectronAPI)

// 类型声明，供 renderer 使用
declare global {
  interface Window {
    api: ElectronAPI
  }
}
