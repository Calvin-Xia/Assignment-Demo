// 与 Worker API 响应一一对应的类型定义

export const TaskStatus = {
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  REVIEW: 'review',
  DONE: 'done',
} as const

export type TaskStatusType = (typeof TaskStatus)[keyof typeof TaskStatus]

export const TASK_STATUS_VALUES: TaskStatusType[] = [
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.REVIEW,
  TaskStatus.DONE,
]

export type WorkspaceRole = 'admin' | 'member'

export interface Workspace {
  id: string
  name: string
  inviteCode: string
  createdBy: string
  createdAt: number
  role: WorkspaceRole
  memberCount: number
  joinedAt?: number
}

export interface WorkspaceMember {
  id: string
  userId: string
  username: string
  nickname: string
  role: WorkspaceRole
  joinedAt: number
}

export interface TaskCounts {
  total: number
  todo: number
  in_progress: number
  review: number
  done: number
}

export interface Assignment {
  id: string
  workspaceId: string
  title: string
  description: string | null
  courseName: string | null
  deadline: number | null
  /** API 返回 0/1，请使用 isArchived() 判断 */
  isArchived: number
  createdBy: string
  createdAt: number
  updatedAt: number
  taskCounts: TaskCounts
}

export interface TaskAssignee {
  id: string
  nickname: string
  username: string
}

export interface Task {
  id: string
  assignmentId: string
  title: string
  description: string | null
  status: TaskStatusType
  assigneeId: string | null
  dueAt: number | null
  order: number
  createdBy: string | null
  createdAt: number
  updatedAt: number
  assignee: TaskAssignee | null
}

export interface Resource {
  id: string
  taskId: string
  name: string
  type: 'link' | 'file'
  url: string | null
  fileSize: number | null
  mimeType: string | null
  createdBy: string | null
  createdAt: number
  creatorNickname: string | null
  downloadUrl: string | null
}

export interface CommentAuthor {
  id: string
  nickname: string
  username: string
}

export interface Comment {
  id: string
  taskId: string
  userId: string
  content: string
  createdAt: number
  author: CommentAuthor
}

export function isArchived(assignment: Pick<Assignment, 'isArchived'>): boolean {
  return assignment.isArchived === 1
}

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
