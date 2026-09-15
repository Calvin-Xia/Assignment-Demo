import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type CreateAssignmentInput, type UpdateAssignmentInput } from '../lib/api-client'
import { queryKeys } from '../lib/query-keys'

export function useAssignments(workspaceId: string | undefined, archived?: boolean) {
  return useQuery({
    queryKey: queryKeys.assignments(workspaceId ?? '', archived),
    queryFn: async () => (await api.assignments.list(workspaceId!, archived)).assignments,
    enabled: !!workspaceId,
  })
}

export function useAssignment(assignmentId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assignment(assignmentId ?? ''),
    queryFn: () => api.assignments.get(assignmentId!),
    enabled: !!assignmentId,
  })
}

function invalidateAssignments(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
) {
  queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'assignments'] })
  queryClient.invalidateQueries({ queryKey: queryKeys.workspace(workspaceId) })
}

export function useCreateAssignment(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateAssignmentInput) => api.assignments.create(workspaceId, input),
    onSuccess: () => invalidateAssignments(queryClient, workspaceId),
  })
}

export function useUpdateAssignment(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAssignmentInput }) =>
      api.assignments.update(id, data),
    onSuccess: (assignment) => {
      queryClient.setQueryData(queryKeys.assignment(assignment.id), assignment)
      invalidateAssignments(queryClient, workspaceId)
    },
  })
}

export function useDeleteAssignment(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.assignments.remove(id),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.assignment(id) })
      queryClient.removeQueries({ queryKey: queryKeys.tasks(id) })
      invalidateAssignments(queryClient, workspaceId)
    },
  })
}
