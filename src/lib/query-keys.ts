/** 集中管理 react-query 的 key，避免各处手写字面量导致缓存失效不一致 */
export const queryKeys = {
  auth: ['auth', 'me'] as const,
  workspaces: ['workspaces'] as const,
  workspace: (id: string) => ['workspaces', id] as const,
  workspaceMembers: (id: string) => ['workspaces', id, 'members'] as const,
  assignments: (workspaceId: string, archived?: boolean) =>
    ['workspaces', workspaceId, 'assignments', archived ?? 'all'] as const,
  assignment: (id: string) => ['assignments', id] as const,
  tasks: (assignmentId: string) => ['assignments', assignmentId, 'tasks'] as const,
  comments: (taskId: string) => ['tasks', taskId, 'comments'] as const,
  resources: (taskId: string) => ['tasks', taskId, 'resources'] as const,
}
