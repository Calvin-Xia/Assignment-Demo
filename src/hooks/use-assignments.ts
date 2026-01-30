import { useState, useCallback } from 'react'
import type { Assignment } from '../types/api'

export function useAssignments() {
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // 获取所有作业
  const fetchAssignments = useCallback(async (): Promise<Assignment[]> => {
    setIsLoading(true)
    try {
      const data = await window.api.getAllAssignments()
      setAssignments(data)
      return data
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 获取单个作业
  const getAssignmentById = useCallback(async (id: string): Promise<Assignment | null> => {
    return await window.api.getAssignmentById(id)
  }, [])

  // 创建作业
  const createAssignment = useCallback(async (data: {
    title: string
    description?: string
    courseName?: string
    deadline?: number
    templateKey?: string
    createdBy: string
  }): Promise<Assignment> => {
    setIsLoading(true)
    try {
      const newAssignment = await window.api.createAssignment({
        title: data.title,
        description: data.description ?? null,
        courseName: data.courseName ?? null,
        deadline: data.deadline ?? null,
        templateKey: data.templateKey ?? null,
        isArchived: false,
        createdBy: data.createdBy,
      })
      setAssignments(prev => [newAssignment, ...prev])
      return newAssignment
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 更新作业
  const updateAssignment = useCallback(async (id: string, data: {
    title?: string
    description?: string
    deadline?: number | null
  }): Promise<Assignment> => {
    setIsLoading(true)
    try {
      const updated = await window.api.updateAssignment(id, data)
      setAssignments(prev => prev.map(a => a.id === id ? updated : a))
      return updated
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 删除作业
  const deleteAssignment = useCallback(async (id: string): Promise<void> => {
    setIsLoading(true)
    try {
      await window.api.deleteAssignment(id)
      setAssignments(prev => prev.filter(a => a.id !== id))
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 归档作业
  const archiveAssignment = useCallback(async (id: string): Promise<Assignment> => {
    setIsLoading(true)
    try {
      const archived = await window.api.archiveAssignment(id)
      setAssignments(prev => prev.map(a => a.id === id ? archived : a))
      return archived
    } finally {
      setIsLoading(false)
    }
  }, [])

  return {
    assignments,
    isLoading,
    fetchAssignments,
    getAssignmentById,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    archiveAssignment,
  }
}
