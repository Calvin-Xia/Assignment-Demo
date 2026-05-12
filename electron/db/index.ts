import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'

export type DatabaseConnection = ReturnType<typeof drizzle>

let currentDb: DatabaseConnection | null = null
let currentDbPath: string | null = null

export function getConnection(): DatabaseConnection | null {
  return currentDb
}

export function getCurrentDbPath(): string | null {
  return currentDbPath
}

export function connectDatabase(dbPath: string): DatabaseConnection {
  // 关闭现有连接
  if (currentDbPath && currentDbPath !== dbPath) {
    closeConnection()
  }

  // 创建新连接
  const sqlite = new Database(dbPath)
  sqlite.pragma('journal_mode = WAL')
  
  currentDb = drizzle(sqlite, { schema })
  currentDbPath = dbPath

  // 初始化表结构
  initializeTables(sqlite)

  return currentDb
}

export function closeConnection(): void {
  if (currentDb) {
    // @ts-ignore - better-sqlite3 内部属性访问
    const sqlite = currentDb['$client'] as Database.Database
    sqlite.close()
    currentDb = null
    currentDbPath = null
  }
}

function initializeTables(sqlite: Database.Database): void {
  // 创建成员表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL UNIQUE,
      nickname TEXT NOT NULL,
      avatar TEXT,
      joined_at INTEGER NOT NULL DEFAULT (unixepoch())
    );
    CREATE INDEX IF NOT EXISTS idx_members_device_id ON members(device_id);
  `)

  // 创建作业表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS assignments (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      course_name TEXT,
      deadline INTEGER,
      template_key TEXT,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
      FOREIGN KEY (created_by) REFERENCES members(id)
    );
    CREATE INDEX IF NOT EXISTS idx_assignments_created_by ON assignments(created_by);
  `)

  // 创建任务表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      assignment_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'todo',
      assignee_id TEXT,
      due_at INTEGER,
      "order" REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
      FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
      FOREIGN KEY (assignee_id) REFERENCES members(id)
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_assignment_id ON tasks(assignment_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_assignee_id ON tasks(assignee_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
  `)

  // 创建资源表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      name TEXT NOT NULL,
      url TEXT,
      file_path TEXT,
      file_size INTEGER,
      mime_type TEXT,
      type TEXT DEFAULT 'link',
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_resources_task_id ON resources(task_id);
  `)

  // 创建评论表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      member_id TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES members(id)
    );
    CREATE INDEX IF NOT EXISTS idx_comments_task_id ON comments(task_id);
    CREATE INDEX IF NOT EXISTS idx_comments_member_id ON comments(member_id);
  `)
}

export { schema }
