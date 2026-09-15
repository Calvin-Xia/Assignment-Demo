import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type CreateTaskInput, type UpdateTaskInput } from '../lib/api-client'
import { queryKeys } from '../lib/query-keys'
import { columnWithout, computeDropOrder } from '../lib/ordering'
import type { Task, TaskStatusType } from '../types/api'

export function useTasks(assignmentId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.tasks(assignmentId ?? ''),
    queryFn: async () => (await api.tasks.list(assignmentId!)).tasks,
    enabled: !!assignmentId,
  })
}

function invalidateTasks(
  queryClient: ReturnType<typeof useQueryClient>,
  assignmentId: string | undefined,
) {
  if (assignmentId) {
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks(assignmentId) })
    // 任务数变化会影响作业卡片上的进度统计
    queryClient.invalidateQueries({ queryKey: queryKeys.assignment(assignmentId) })
  }
}

export function useCreateTask(assignmentId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateTaskInput) => api.tasks.create(assignmentId, input),
    onSuccess: () => invalidateTasks(queryClient, assignmentId),
  })
}

export function useUpdateTask(assignmentId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTaskInput }) => api.tasks.update(id, data),
    onSuccess: () => invalidateTasks(queryClient, assignmentId),
  })
}

export function useDeleteTask(assignmentId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => api.tasks.remove(id),
    onSuccess: () => invalidateTasks(queryClient, assignmentId),
  })
}

interface ReorderInput {
  id: string
  newOrder: number
  status?: TaskStatusType
}

/**
 * 拖拽排序使用乐观更新：先按本地顺序重排缓存，再发请求。
 * 失败时回滚到快照，避免界面停留在错误顺序。
 */
export function useReorderTask(assignmentId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, newOrder, status }: ReorderInput) => api.tasks.reorder(id, newOrder, status),

    onMutate: async ({ id, newOrder, status }: ReorderInput) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks(assignmentId) })

      const previous = queryClient.getQueryData<Task[]>(queryKeys.tasks(assignmentId))

      if (previous) {
        queryClient.setQueryData<Task[]>(
          queryKeys.tasks(assignmentId),
          previous.map((task) =>
            task.id === id
              ? { ...task, order: newOrder, status: status ?? task.status }
              : task,
          ),
        )
      }

      return { previous }
    },

    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.tasks(assignmentId), context.previous)
      }
    },

    onSettled: () => invalidateTasks(queryClient, assignmentId),
  })
}

/** 在同一列内把任务移动到目标位置，计算相邻两项的中点 order */
export function useMoveTask(assignmentId: string) {
  const queryClient = useQueryClient()
  const reorder = useReorderTask(assignmentId)

  return async (taskId: string, targetStatus: TaskStatusType, targetIndex: number) => {
    const tasks = queryClient.getQueryData<Task[]>(queryKeys.tasks(assignmentId)) ?? []
    const column = columnWithout(tasks, targetStatus, taskId)
    const newOrder = computeDropOrder(column, targetIndex)

    await reorder.mutateAsync({ id: taskId, newOrder, status: targetStatus })
  }
}
