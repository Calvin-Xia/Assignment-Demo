import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { AppEvent, AppEventType } from '../types/electron'

const EVENT_QUERY_MAP: Partial<Record<AppEventType, string[]>> = {
  'task:created': ['tasks'],
  'task:updated': ['tasks'],
  'task:deleted': ['tasks'],
  'assignment:created': ['assignments'],
  'assignment:updated': ['assignments'],
  'assignment:deleted': ['assignments'],
  'member:updated': ['members', 'member'],
}

export function useDatabaseSync(): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    const unsubscribe = window.api.onEvent((event: AppEvent) => {
      const queryKeys = EVENT_QUERY_MAP[event.type]
      if (!queryKeys) return

      for (const key of queryKeys) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
    })

    return unsubscribe
  }, [queryClient])
}
