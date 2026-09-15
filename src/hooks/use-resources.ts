import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api-client'
import { queryKeys } from '../lib/query-keys'
import type { Resource } from '../types/api'

export function useResources(taskId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.resources(taskId ?? ''),
    queryFn: async () => (await api.resources.list(taskId!)).resources,
    enabled: !!taskId && enabled,
  })
}

export function useCreateLinkResource(taskId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ name, url }: { name: string; url: string }) =>
      api.resources.createLink(taskId, name, url),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.resources(taskId) }),
  })
}

export function useUploadResource(taskId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (file: File) => api.resources.upload(taskId, file),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.resources(taskId) }),
  })
}

export function useDeleteResource(taskId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (resourceId: string) => api.resources.remove(resourceId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.resources(taskId) }),
  })
}

export function useDownloadResource() {
  return useMutation({
    mutationFn: (resource: Resource) => api.resources.download(resource),
  })
}
