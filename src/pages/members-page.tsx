import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Search, Users, Pencil, ListTodo } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useMember } from '@/hooks/use-member'
import { useAssignments } from '@/hooks/use-assignments'
import type { Member } from '@/types/api'
import { cn, formatDate, generateAvatarColor, getInitials } from '@/lib/utils'

export function MembersPage() {
  const navigate = useNavigate()
  const { deviceId, getAllMembers, updateNickname: updateMemberNickname } = useMember()
  const { assignments: assignmentsData } = useAssignments()
  const queryClient = useQueryClient()

  const [members, setMembers] = useState<Member[]>([])
  const [taskCounts, setTaskCounts] = useState<Record<string, number>>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [editingMember, setEditingMember] = useState<Member | null>(null)
  const [editNickname, setEditNickname] = useState('')
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const allMembers = await getAllMembers()
      setMembers(allMembers)

      const counts: Record<string, number> = {}

      for (const assignment of assignmentsData) {
        const tasks = await queryClient.fetchQuery({
          queryKey: ['tasks', assignment.id],
          queryFn: () => window.api.getTasksByAssignment(assignment.id),
        })
        for (const task of tasks) {
          if (task.assigneeId) {
            counts[task.assigneeId] = (counts[task.assigneeId] || 0) + 1
          }
        }
      }

      setTaskCounts(counts)
    } finally {
      setIsLoading(false)
    }
  }

  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return members
    const query = searchQuery.toLowerCase()
    return members.filter(m => m.nickname.toLowerCase().includes(query))
  }, [members, searchQuery])

  const handleEditNickname = (member: Member) => {
    setEditingMember(member)
    setEditNickname(member.nickname)
    setIsEditDialogOpen(true)
  }

  const handleSaveNickname = async () => {
    if (!editingMember || !editNickname.trim()) return

    if (editingMember.deviceId === deviceId) {
      await updateMemberNickname(editNickname.trim())
    } else {
      await window.api.updateMember(editingMember.id, { nickname: editNickname.trim() })
    }

    setMembers(prev =>
      prev.map(m =>
        m.id === editingMember.id ? { ...m, nickname: editNickname.trim() } : m
      )
    )

    setIsEditDialogOpen(false)
    setEditingMember(null)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-semibold">成员管理</h1>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Users className="h-4 w-4" />
                <span>{members.length} 位成员</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="p-6 max-w-4xl mx-auto">
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索成员昵称..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">
              {searchQuery ? '未找到匹配的成员' : '暂无成员'}
            </h3>
            <p className="text-muted-foreground">
              {searchQuery ? '请尝试其他搜索词' : '成员将在加入协作空间后显示'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredMembers.map((member) => {
              const isCurrentUser = member.deviceId === deviceId
              const taskCount = taskCounts[member.id] || 0

              return (
                <Card
                  key={member.id}
                  className={cn(
                    'transition-colors',
                    isCurrentUser && 'border-primary/50 bg-primary/5'
                  )}
                >
                  <CardContent className="flex items-center gap-4 py-4">
                    <div
                      className={cn(
                        'h-10 w-10 rounded-full flex items-center justify-center shrink-0 text-white text-sm font-medium',
                        generateAvatarColor(member.nickname)
                      )}
                    >
                      {getInitials(member.nickname)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{member.nickname}</p>
                        {isCurrentUser && (
                          <Badge variant="secondary" className="shrink-0">
                            我
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        加入于 {formatDate(member.joinedAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground shrink-0">
                      <ListTodo className="h-4 w-4" />
                      <span>{taskCount} 个任务</span>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      onClick={() => handleEditNickname(member)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>修改昵称</DialogTitle>
            <DialogDescription>
              为 {editingMember?.nickname} 修改显示昵称
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="输入新昵称"
              value={editNickname}
              onChange={(e) => setEditNickname(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveNickname()}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsEditDialogOpen(false)
                setEditingMember(null)
              }}
            >
              取消
            </Button>
            <Button onClick={handleSaveNickname} disabled={!editNickname.trim()}>
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
