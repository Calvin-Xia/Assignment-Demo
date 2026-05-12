import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Assignment } from '../types/api'

export function useAssignments() {
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery<Assignment[]>({
    queryKey: ['assignments'],
    queryFn: () => window.api.getAllAssignments(),
  })

  const createMutation = useMutation({
    mutationFn: (data: {
      title: string
      description?: string
      courseName?: string
      deadline?: number
      templateKey?: string
      createdBy: string
    }): Promise<Assignment> =>
      window.api.createAssignment({
        title: data.title,
        description: data.description ?? null,
        courseName: data.courseName ?? null,
        deadline: data.deadline ?? null,
        templateKey: data.templateKey ?? null,
        isArchived: false,
        createdBy: data.createdBy,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string
      data: {
        title?: string
        description?: string | null
        courseName?: string | null
        deadline?: number | null
        templateKey?: string | null
        isArchived?: boolean
      }
    }): Promise<Assignment> => window.api.updateAssignment(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string): Promise<void> => window.api.deleteAssignment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
  })

  const archiveMutation = useMutation({
    mutationFn: (id: string): Promise<Assignment> => window.api.archiveAssignment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
  })

  const createAssignment = (data: {
    title: string
    description?: string
    courseName?: string
    deadline?: number
    templateKey?: string
    createdBy: string
  }): Promise<Assignment> => createMutation.mutateAsync(data)

  const updateAssignment = (
    id: string,
    data: {
      title?: string
      description?: string | null
      courseName?: string | null
      deadline?: number | null
      templateKey?: string | null
      isArchived?: boolean
    }
  ): Promise<Assignment> => updateMutation.mutateAsync({ id, data })

  const deleteAssignment = (id: string): Promise<void> => deleteMutation.mutateAsync(id)

  const archiveAssignment = (id: string): Promise<Assignment> =>
    archiveMutation.mutateAsync(id)

  return {
    assignments: data ?? [],
    isLoading,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    archiveAssignment,
    getAssignmentById,
  }
}

async function getAssignmentById(id: string): Promise<Assignment | null> {
  return await window.api.getAssignmentById(id)
}
