import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

// 成员表
export const members = sqliteTable('members', {
  id: text('id').primaryKey(),
  deviceId: text('device_id').notNull().unique(),
  nickname: text('nickname').notNull(),
  avatar: text('avatar'),
  joinedAt: integer('joined_at')
    .notNull()
    .default(sql`(unixepoch())`),
})

// 作业表
export const assignments = sqliteTable('assignments', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  courseName: text('course_name'),
  deadline: integer('deadline'),
  templateKey: text('template_key'),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  createdBy: text('created_by')
    .notNull()
    .references(() => members.id),
  createdAt: integer('created_at')
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at')
    .notNull()
    .default(sql`(unixepoch())`),
})

// 任务状态枚举
export const TaskStatus = {
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  REVIEW: 'review',
  DONE: 'done',
} as const

export type TaskStatusType = typeof TaskStatus[keyof typeof TaskStatus]

// 任务表
export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id')
    .notNull()
    .references(() => assignments.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  status: text('status').notNull().default(TaskStatus.TODO),
  assigneeId: text('assignee_id').references(() => members.id),
  dueAt: integer('due_at'),
  order: real('order').notNull().default(0),
  createdAt: integer('created_at')
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at')
    .notNull()
    .default(sql`(unixepoch())`),
})

// 资源表
export const resources = sqliteTable('resources', {
  id: text('id').primaryKey(),
  taskId: text('task_id')
    .notNull()
    .references(() => tasks.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  url: text('url'),
  filePath: text('file_path'),
  fileSize: integer('file_size'),
  mimeType: text('mime_type'),
  type: text('type').default('link'),
  createdAt: integer('created_at')
    .notNull()
    .default(sql`(unixepoch())`),
})

// 评论表
export const comments = sqliteTable('comments', {
  id: text('id').primaryKey(),
  taskId: text('task_id')
    .notNull()
    .references(() => tasks.id, { onDelete: 'cascade' }),
  memberId: text('member_id')
    .notNull()
    .references(() => members.id),
  content: text('content').notNull(),
  createdAt: integer('created_at')
    .notNull()
    .default(sql`(unixepoch())`),
})

// 类型导出
export type Member = typeof members.$inferSelect
export type NewMember = typeof members.$inferInsert

export type Assignment = typeof assignments.$inferSelect
export type NewAssignment = typeof assignments.$inferInsert

export type Task = typeof tasks.$inferSelect
export type NewTask = typeof tasks.$inferInsert

export type Resource = typeof resources.$inferSelect
export type NewResource = typeof resources.$inferInsert

export type Comment = typeof comments.$inferSelect
export type NewComment = typeof comments.$inferInsert
