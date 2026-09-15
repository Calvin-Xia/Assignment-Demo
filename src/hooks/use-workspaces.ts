import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api-client'
import { queryKeys } from '../lib/query-keys'
import type { Workspace, WorkspaceMember } from '../types/api'

export function useWorkspaces() {
  return useQuery({
    queryKey: queryKeys.workspaces,
    queryFn: async () => (await api.workspaces.list()).workspaces,
  })
}

export function useWorkspace(workspaceId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.workspace(workspaceId ?? ''),
    queryFn: () => api.workspaces.get(workspaceId!),
    enabled: !!workspaceId,
  })
}

export function useWorkspaceMembers(workspaceId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.workspaceMembers(workspaceId ?? ''),
    queryFn: async () => (await api.workspaces.members(workspaceId!)).members,
    enabled: !!workspaceId,
  })
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (name: string) => api.workspaces.create(name),
    onSuccess: (workspace) => {
      queryClient.setQueryData(queryKeys.workspace(workspace.id), workspace)
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces })
    },
  })
}

export function useJoinWorkspace() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (inviteCode: string) => api.workspaces.join(inviteCode),
    onSuccess: (workspace) => {
      queryClient.setQueryData(queryKeys.workspace(workspace.id), workspace)
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces })
    },
  })
}

export function useRegenerateInvite(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => api.workspaces.regenerateInvite(workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspace(workspaceId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces })
    },
  })
}

export function useRemoveMember(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (memberId: string) => api.workspaces.removeMember(workspaceId, memberId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaceMembers(workspaceId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.workspace(workspaceId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces })
    },
  })
}

export function useDeleteWorkspace() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (workspaceId: string) => api.workspaces.remove(workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces })
    },
  })
}

export type { Workspace, WorkspaceMember }
