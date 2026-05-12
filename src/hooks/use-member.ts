import { useState, useEffect, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Member } from '../types/api'

export function useMember() {
  const [deviceId, setDeviceId] = useState<string>('')
  const [nickname, setNickname] = useState<string>('')
  const queryClient = useQueryClient()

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

  // Current member query (getOrCreate ensures member exists in DB)
  const { data: currentMember = null, isLoading: isMemberLoading } = useQuery<Member | null>({
    queryKey: ['member', deviceId],
    queryFn: () => window.api.getOrCreateMember(deviceId, nickname || '匿名用户'),
    enabled: !!deviceId,
  })

  // All members query
  useQuery<Member[]>({
    queryKey: ['members'],
    queryFn: () => window.api.getAllMembers(),
  })

  // Update nickname mutation
  const updateNicknameMutation = useMutation({
    mutationFn: async (newNickname: string) => {
      if (!currentMember) throw new Error('No current member')
      await window.api.setNickname(newNickname)
      return await window.api.updateMember(currentMember.id, { nickname: newNickname })
    },
    onSuccess: (_, newNickname) => {
      setNickname(newNickname)
      queryClient.invalidateQueries({ queryKey: ['members'] })
      queryClient.invalidateQueries({ queryKey: ['member', deviceId] })
    },
  })

  // 确保成员存在（自动创建或更新）
  const ensureMember = useCallback(
    async (name?: string): Promise<Member | null> => {
      if (!deviceId) return null

      const memberName = name || nickname || '匿名用户'

      // 如果使用了新昵称，保存它
      if (name && name !== nickname) {
        await window.api.setNickname(name)
        setNickname(name)
      }

      // Fetch/create the member with the resolved name
      const member = await queryClient.fetchQuery<Member | null>({
        queryKey: ['member', deviceId],
        queryFn: () => window.api.getOrCreateMember(deviceId, memberName),
      })

      return member
    },
    [deviceId, nickname, queryClient]
  )

  // 更新昵称
  const updateNickname = useCallback(
    async (newNickname: string): Promise<void> => {
      await updateNicknameMutation.mutateAsync(newNickname)
    },
    [updateNicknameMutation]
  )

  // 获取所有成员
  const getAllMembers = useCallback(async (): Promise<Member[]> => {
    return queryClient.fetchQuery<Member[]>({
      queryKey: ['members'],
      queryFn: () => window.api.getAllMembers(),
    })
  }, [queryClient])

  // 更新本地昵称状态（不涉及数据库）
  const updateLocalNickname = useCallback((name: string) => {
    setNickname(name)
  }, [])

  const isLoading = isMemberLoading || updateNicknameMutation.isPending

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
