// Electron API 类型声明
import type { Member, Assignment, Task, Resource, Comment } from './api'

export interface ElectronAPI {
  // App 信息
  getDeviceId: () => Promise<string>
  getNickname: () => Promise<string>
  setNickname: (nickname: string) => Promise<string>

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
}

declare global {
  interface Window {
    api: ElectronAPI
  }
}

export {}
