import { and, eq } from 'drizzle-orm'
import type { DrizzleD1Database } from 'drizzle-orm/d1'
import { assignments, tasks, workspaceMembers, workspaces, type Assignment, type Task } from '../db/schema'
import type { WorkspaceRole } from '../types'

/**
 * Resolves the caller's role in a workspace, or null when they are not a member.
 * Every workspace-scoped route funnels through here so that authorisation has a
 * single implementation.
 */
export async function getWorkspaceRole(
  db: DrizzleD1Database<any>,
  workspaceId: string,
  userId: string
): Promise<WorkspaceRole | null> {
  const row = await db
    .select({ role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)))
    .get()

  return (row?.role as WorkspaceRole | undefined) ?? null
}

export async function workspaceExists(
  db: DrizzleD1Database<any>,
  workspaceId: string
): Promise<boolean> {
  const row = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .get()
  return !!row
}

export interface AssignmentAccess {
  assignment: Assignment
  role: WorkspaceRole
}

/**
 * Loads an assignment together with the caller's role in its workspace.
 * Returns null when the assignment does not exist (callers should 404) and
 * `forbidden: true` when it exists but the caller is not a member (403).
 */
export async function getAssignmentAccess(
  db: DrizzleD1Database<any>,
  assignmentId: string,
  userId: string
): Promise<AssignmentAccess | { forbidden: true } | null> {
  const assignment = await db
    .select()
    .from(assignments)
    .where(eq(assignments.id, assignmentId))
    .get()

  if (!assignment) return null

  const role = await getWorkspaceRole(db, assignment.workspaceId, userId)
  if (!role) return { forbidden: true }

  return { assignment, role }
}

export interface TaskAccess {
  task: Task
  assignment: Assignment
  role: WorkspaceRole
}

/** Loads a task plus its assignment and the caller's workspace role. */
export async function getTaskAccess(
  db: DrizzleD1Database<any>,
  taskId: string,
  userId: string
): Promise<TaskAccess | { forbidden: true } | null> {
  const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).get()
  if (!task) return null

  const assignment = await db
    .select()
    .from(assignments)
    .where(eq(assignments.id, task.assignmentId))
    .get()

  if (!assignment) return null

  const role = await getWorkspaceRole(db, assignment.workspaceId, userId)
  if (!role) return { forbidden: true }

  return { task, assignment, role }
}

export function isForbidden<T>(result: T | { forbidden: true } | null): result is { forbidden: true } {
  return result !== null && typeof result === 'object' && 'forbidden' in (result as object)
}
