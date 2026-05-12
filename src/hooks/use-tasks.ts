import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Task, Resource, Comment } from '../types/api'

export function useTasks(assignmentId?: string) {
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery<Task[]>({
    queryKey: ['tasks', assignmentId],
    queryFn: () => {
      if (!assignmentId) throw new Error('assignmentId is required')
      return window.api.getTasksByAssignment(assignmentId)
    },
    enabled: !!assignmentId,
  })

  const invalidateTasks = () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] })
  }

  const createTaskMutation = useMutation({
    mutationFn: (data: {
      assignmentId: string
      title: string
      description?: string
      assigneeId?: string
      dueAt?: number
    }): Promise<Task> =>
      window.api.createTask({
        ...data,
        description: data.description ?? null,
        assigneeId: data.assigneeId ?? null,
        dueAt: data.dueAt ?? null,
        status: 'todo',
        order: 0,
      }),
    onSuccess: invalidateTasks,
  })

  const updateTaskMutation = useMutation({
    mutationFn: (params: {
      id: string
      data: {
        title?: string
        description?: string
        assigneeId?: string | null
        dueAt?: number | null
      }
    }): Promise<Task> => window.api.updateTask(params.id, params.data),
    onSuccess: invalidateTasks,
  })

  const updateTaskStatusMutation = useMutation({
    mutationFn: (params: { id: string; status: string }): Promise<Task> =>
      window.api.updateTaskStatus(params.id, params.status),
    onSuccess: invalidateTasks,
  })

  const moveTaskMutation = useMutation({
    mutationFn: (params: { id: string; status: string }): Promise<Task> =>
      window.api.moveTask(params.id, params.status),
    onSuccess: invalidateTasks,
  })

  const deleteTaskMutation = useMutation({
    mutationFn: (id: string): Promise<void> => window.api.deleteTask(id),
    onSuccess: invalidateTasks,
  })

  const reorderTasksMutation = useMutation({
    mutationFn: (params: {
      assignmentId: string
      taskOrders: { id: string; order: number }[]
    }): Promise<void> => window.api.reorderTasks(params.assignmentId, params.taskOrders),
    onSuccess: invalidateTasks,
  })

  const addResourceMutation = useMutation({
    mutationFn: (params: {
      taskId: string
      name: string
      url: string
      type: string
    }): Promise<Resource> =>
      window.api.createResource({
        taskId: params.taskId,
        name: params.name,
        url: params.url,
        filePath: null,
        fileSize: null,
        mimeType: null,
        type: params.type,
      }),
    onSuccess: invalidateTasks,
  })

  const removeResourceMutation = useMutation({
    mutationFn: (resourceId: string): Promise<void> =>
      window.api.deleteResource(resourceId),
    onSuccess: invalidateTasks,
  })

  const addCommentMutation = useMutation({
    mutationFn: (params: {
      taskId: string
      memberId: string
      content: string
    }): Promise<Comment> =>
      window.api.createComment({
        taskId: params.taskId,
        memberId: params.memberId,
        content: params.content,
      }),
    onSuccess: invalidateTasks,
  })

  const removeCommentMutation = useMutation({
    mutationFn: (commentId: string): Promise<void> =>
      window.api.deleteComment(commentId),
    onSuccess: invalidateTasks,
  })

  return {
    tasks: data ?? [],
    isLoading,
    createTask: createTaskMutation.mutateAsync,
    updateTask: (
      id: string,
      data: {
        title?: string
        description?: string
        assigneeId?: string | null
        dueAt?: number | null
      }
    ) => updateTaskMutation.mutateAsync({ id, data }),
    updateTaskStatus: (id: string, status: string) =>
      updateTaskStatusMutation.mutateAsync({ id, status }),
    moveTask: (id: string, status: string) =>
      moveTaskMutation.mutateAsync({ id, status }),
    deleteTask: deleteTaskMutation.mutateAsync,
    reorderTasks: (
      assignmentId: string,
      taskOrders: { id: string; order: number }[]
    ) => reorderTasksMutation.mutateAsync({ assignmentId, taskOrders }),
    addResource: (taskId: string, name: string, url: string, type: string = 'link') =>
      addResourceMutation.mutateAsync({ taskId, name, url, type }),
    removeResource: removeResourceMutation.mutateAsync,
    addComment: (taskId: string, memberId: string, content: string) =>
      addCommentMutation.mutateAsync({ taskId, memberId, content }),
    removeComment: removeCommentMutation.mutateAsync,
  }
}
