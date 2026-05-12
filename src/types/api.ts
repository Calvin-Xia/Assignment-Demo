// 本地类型定义 - 不依赖 electron 目录

export const TaskStatus = {
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  REVIEW: 'review',
  DONE: 'done',
} as const

export type TaskStatusType = typeof TaskStatus[keyof typeof TaskStatus]

export interface Member {
  id: string
  deviceId: string
  nickname: string
  avatar: string | null
  joinedAt: number
}

export interface Assignment {
  id: string
  title: string
  description: string | null
  courseName: string | null
  deadline: number | null
  templateKey: string | null
  isArchived: boolean
  createdBy: string
  createdAt: number
  updatedAt: number
}

export interface Task {
  id: string
  assignmentId: string
  title: string
  description: string | null
  status: 'todo' | 'in_progress' | 'review' | 'done'
  assigneeId: string | null
  dueAt: number | null
  order: number
  createdAt: number
  updatedAt: number
}

export interface Resource {
  id: string
  taskId: string
  name: string
  url: string | null
  filePath: string | null
  fileSize: number | null
  mimeType: string | null
  type: string
  createdAt: number
}

export interface Comment {
  id: string
  taskId: string
  memberId: string
  content: string
  createdAt: number
}
