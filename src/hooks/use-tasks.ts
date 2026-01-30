import { useState, useCallback } from 'react'
import type { Task, Resource, Comment } from '../types/api'

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // 获取作业下的所有任务
  const fetchTasks = useCallback(async (assignmentId: string): Promise<Task[]> => {
    setIsLoading(true)
    try {
      const data = await window.api.getTasksByAssignment(assignmentId)
      setTasks(data)
      return data
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 创建任务
  const createTask = useCallback(async (data: {
    assignmentId: string
    title: string
    description?: string
    assigneeId?: string
    dueAt?: number
  }): Promise<Task> => {
    setIsLoading(true)
    try {
      const newTask = await window.api.createTask({
        ...data,
        description: data.description ?? null,
        assigneeId: data.assigneeId ?? null,
        dueAt: data.dueAt ?? null,
        status: 'todo',
        order: 0,
      })
      setTasks(prev => [...prev, newTask])
      return newTask
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 更新任务
  const updateTask = useCallback(async (id: string, data: {
    title?: string
    description?: string
    assigneeId?: string | null
    dueAt?: number | null
  }): Promise<Task> => {
    setIsLoading(true)
    try {
      const updated = await window.api.updateTask(id, data)
      setTasks(prev => prev.map(t => t.id === id ? updated : t))
      return updated
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 更新任务状态
  const updateTaskStatus = useCallback(async (id: string, status: string): Promise<Task> => {
    const updated = await window.api.updateTaskStatus(id, status)
    setTasks(prev => prev.map(t => t.id === id ? updated : t))
    return updated
  }, [])

  // 移动任务到指定状态
  const moveTask = useCallback(async (id: string, status: string): Promise<Task> => {
    const updated = await window.api.moveTask(id, status)
    setTasks(prev => prev.map(t => t.id === id ? updated : t))
    return updated
  }, [])

  // 删除任务
  const deleteTask = useCallback(async (id: string): Promise<void> => {
    setIsLoading(true)
    try {
      await window.api.deleteTask(id)
      setTasks(prev => prev.filter(t => t.id !== id))
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 重新排序任务
  const reorderTasks = useCallback(async (assignmentId: string, taskOrders: { id: string; order: number }[]): Promise<void> => {
    await window.api.reorderTasks(assignmentId, taskOrders)
    // 本地更新顺序
    setTasks(prev => {
      const orderMap = new Map(taskOrders.map(to => [to.id, to.order]))
      return prev.map(t => ({
        ...t,
        order: orderMap.get(t.id) ?? t.order,
      })).sort((a, b) => a.order - b.order)
    })
  }, [])

  // 添加资源
  const addResource = useCallback(async (taskId: string, name: string, url: string, type: string = 'link'): Promise<Resource> => {
    const resource = await window.api.createResource({
      taskId,
      name,
      url,
      type,
    })
    return resource
  }, [])

  // 删除资源
  const removeResource = useCallback(async (resourceId: string): Promise<void> => {
    await window.api.deleteResource(resourceId)
  }, [])

  // 添加评论
  const addComment = useCallback(async (taskId: string, memberId: string, content: string): Promise<Comment> => {
    const comment = await window.api.createComment({
      taskId,
      memberId,
      content,
    })
    return comment
  }, [])

  // 删除评论
  const removeComment = useCallback(async (commentId: string): Promise<void> => {
    await window.api.deleteComment(commentId)
  }, [])

  return {
    tasks,
    isLoading,
    fetchTasks,
    createTask,
    updateTask,
    updateTaskStatus,
    moveTask,
    deleteTask,
    reorderTasks,
    addResource,
    removeResource,
    addComment,
    removeComment,
  }
}


