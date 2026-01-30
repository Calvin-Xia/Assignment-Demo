import { useState, useEffect, useCallback } from 'react'

const RECENT_WORKSPACES_KEY = 'recent-workspaces'
const MAX_RECENT = 10

export function useWorkspace() {
  const [currentWorkspace, setCurrentWorkspace] = useState<string | null>(null)
  const [recentWorkspaces, setRecentWorkspaces] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // 加载最近的 workspaces
  useEffect(() => {
    const stored = localStorage.getItem(RECENT_WORKSPACES_KEY)
    if (stored) {
      try {
        setRecentWorkspaces(JSON.parse(stored))
      } catch {
        setRecentWorkspaces([])
      }
    }
  }, [])

  // 保存到最近列表
  const addToRecent = useCallback((path: string) => {
    setRecentWorkspaces(prev => {
      const filtered = prev.filter(p => p !== path)
      const updated = [path, ...filtered].slice(0, MAX_RECENT)
      localStorage.setItem(RECENT_WORKSPACES_KEY, JSON.stringify(updated))
      return updated
    })
  }, [])

  // 从最近列表移除
  const removeFromRecent = useCallback((path: string) => {
    setRecentWorkspaces(prev => {
      const updated = prev.filter(p => p !== path)
      localStorage.setItem(RECENT_WORKSPACES_KEY, JSON.stringify(updated))
      return updated
    })
  }, [])

  // 创建新 workspace
  const createWorkspace = useCallback(async () => {
    setIsLoading(true)
    try {
      const filePath = await window.api.showSaveDialog('workspace.db')
      if (!filePath) return null

      const path = await window.api.createWorkspace(filePath)
      setCurrentWorkspace(path)
      if (path) {
        addToRecent(path)
      }
      return path
    } finally {
      setIsLoading(false)
    }
  }, [addToRecent])

  // 打开 workspace
  const openWorkspace = useCallback(async (filePath?: string) => {
    setIsLoading(true)
    try {
      let path: string | null
      
      if (filePath) {
        path = await window.api.openWorkspace(filePath)
      } else {
        path = await window.api.showOpenDialog()
        if (!path) return null
        path = await window.api.openWorkspace(path)
      }

      setCurrentWorkspace(path)
      addToRecent(path)
      return path
    } finally {
      setIsLoading(false)
    }
  }, [addToRecent])

  // 关闭 workspace
  const closeWorkspace = useCallback(async () => {
    await window.api.closeWorkspace()
    setCurrentWorkspace(null)
  }, [])

  // 检查当前 workspace
  const checkCurrentWorkspace = useCallback(async () => {
    const path = await window.api.getCurrentWorkspace()
    setCurrentWorkspace(path)
    return path
  }, [])

  return {
    currentWorkspace,
    recentWorkspaces,
    isLoading,
    createWorkspace,
    openWorkspace,
    closeWorkspace,
    checkCurrentWorkspace,
    removeFromRecent,
  }
}
