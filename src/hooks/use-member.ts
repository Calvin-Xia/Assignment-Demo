import { useState, useEffect, useCallback } from 'react'
import type { Member } from '../types/api'

export function useMember() {
  const [currentMember, setCurrentMember] = useState<Member | null>(null)
  const [deviceId, setDeviceId] = useState<string>('')
  const [nickname, setNickname] = useState<string>('')
  const [isLoading, setIsLoading] = useState(false)

  // 初始化：获取 deviceId 和 nickname
  useEffect(() => {
    const init = async () => {
      const id = await window.api.getDeviceId()
      const name = await window.api.getNickname()
      setDeviceId(id)
      setNickname(name)
    }
    init()
  }, [])

  // 确保成员存在（自动创建或更新）
  const ensureMember = useCallback(async (name?: string): Promise<Member | null> => {
    if (!deviceId) return null
    
    setIsLoading(true)
    try {
      const memberName = name || nickname || '匿名用户'
      const member = await window.api.getOrCreateMember(deviceId, memberName)
      setCurrentMember(member)
      
      // 如果使用了新昵称，保存它
      if (name && name !== nickname) {
        await window.api.setNickname(name)
        setNickname(name)
      }
      
      return member
    } finally {
      setIsLoading(false)
    }
  }, [deviceId, nickname])

  // 更新昵称
  const updateNickname = useCallback(async (newNickname: string): Promise<void> => {
    if (!currentMember) return
    
    setIsLoading(true)
    try {
      await window.api.setNickname(newNickname)
      setNickname(newNickname)
      
      const updated = await window.api.updateMember(currentMember.id, { nickname: newNickname })
      setCurrentMember(updated)
    } finally {
      setIsLoading(false)
    }
  }, [currentMember])

  // 获取所有成员
  const getAllMembers = useCallback(async (): Promise<Member[]> => {
    return await window.api.getAllMembers()
  }, [])

  // 更新本地昵称状态（不涉及数据库）
  const updateLocalNickname = useCallback((name: string) => {
    setNickname(name)
  }, [])

  return {
    currentMember,
    deviceId,
    nickname,
    isLoading,
    ensureMember,
    updateNickname,
    getAllMembers,
    setNickname: updateLocalNickname,
  }
}
