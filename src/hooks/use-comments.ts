import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api-client'
import { queryKeys } from '../lib/query-keys'

export function useComments(taskId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.comments(taskId ?? ''),
    queryFn: async () => (await api.comments.list(taskId!)).comments,
    enabled: !!taskId && enabled,
  })
}

export function useCreateComment(taskId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (content: string) => api.comments.create(taskId, content),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.comments(taskId) }),
  })
}

export function useDeleteComment(taskId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (commentId: string) => api.comments.remove(commentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.comments(taskId) }),
  })
}
