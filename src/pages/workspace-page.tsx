import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus, Users, Calendar, Archive, MoreHorizontal, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { useAssignments } from '@/hooks/use-assignments'
import { useMember } from '@/hooks/use-member'
import { useWorkspace } from '@/hooks/use-workspace'
import type { Assignment } from '@/types/api'
import { formatDate, calculateProgress } from '@/lib/utils'

export function WorkspacePage() {
  const navigate = useNavigate()
  const { assignments, createAssignment, archiveAssignment } = useAssignments()
  const queryClient = useQueryClient()
  const { currentMember, getAllMembers } = useMember()
  const { currentWorkspace } = useWorkspace()
  
  const [members, setMembers] = useState<number>(0)
  const [assignmentsWithProgress, setAssignmentsWithProgress] = useState<Array<Assignment & { progress: number }>>([])
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCourseName, setNewCourseName] = useState('')
  const [newDueAt, setNewDueAt] = useState('')
  const [newTemplateKey, setNewTemplateKey] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    const allMembers = await getAllMembers()
    setMembers(allMembers.length)
  }

  useEffect(() => {
    const loadProgress = async () => {
      const withProgress = await Promise.all(
        assignments.map(async (assignment) => {
          const tasks = await queryClient.fetchQuery({
            queryKey: ['tasks', assignment.id],
            queryFn: () => window.api.getTasksByAssignment(assignment.id),
          })
          return {
            ...assignment,
            progress: calculateProgress(tasks),
          }
        })
      )
      setAssignmentsWithProgress(withProgress)
    }
    loadProgress()
  }, [assignments])

  const handleCreateAssignment = async () => {
    setError('')
    
    if (!newTitle.trim()) {
      setError('标题不能为空')
      return
    }

    if (newDueAt && !isValidDate(newDueAt)) {
      setError('截止日期格式不正确，请使用 YYYY-MM-DD 格式')
      return
    }

    if (!currentMember) return

    try {
      await createAssignment({
        title: newTitle.trim(),
        courseName: newCourseName.trim() || undefined,
        deadline: newDueAt ? parseDate(newDueAt) : undefined,
        templateKey: newTemplateKey.trim() || undefined,
        createdBy: currentMember.id,
      })

      setNewTitle('')
      setNewCourseName('')
      setNewDueAt('')
      setNewTemplateKey('')
      setIsCreateDialogOpen(false)
    } catch (err) {
      setError('创建作业失败，请重试')
    }
  }

  const handleArchive = async (id: string) => {
    if (confirm('确定要归档这个作业吗？')) {
      await archiveAssignment(id)
    }
  }

  const isValidDate = (dateStr: string): boolean => {
    const regex = /^\d{4}-\d{2}-\d{2}$/
    if (!regex.test(dateStr)) return false
    
    const date = new Date(dateStr)
    return !isNaN(date.getTime())
  }

  const parseDate = (dateStr: string): number => {
    const date = new Date(dateStr)
    return Math.floor(date.getTime() / 1000)
  }

  const activeAssignments = assignmentsWithProgress.filter(a => !a.isArchived)
  const archivedAssignments = assignmentsWithProgress.filter(a => a.isArchived)

  const getWorkspaceName = () => {
    if (!currentWorkspace) return '未命名 Workspace'
    const parts = currentWorkspace.split(/[/\\]/)
    const fileName = parts[parts.length - 1]
    return fileName.replace('.db', '')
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
              <h1 className="text-xl font-semibold">{getWorkspaceName()}</h1>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  <span>{members} 位成员</span>
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  <span>{activeAssignments.length} 个进行中的作业</span>
                </div>
              </div>
            </div>
          </div>
          
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            新建作业
          </Button>
        </div>
      </header>

      <div className="p-6 max-w-6xl mx-auto">
        {activeAssignments.length === 0 && archivedAssignments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Calendar className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">还没有作业</h3>
            <p className="text-muted-foreground mb-4">创建你的第一个作业开始协作吧</p>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              新建作业
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            {activeAssignments.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold mb-4">进行中的作业</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeAssignments.map((assignment) => (
                    <Card
                      key={assignment.id}
                      className="cursor-pointer hover:shadow-lg transition-shadow"
                      onClick={() => navigate(`/assignment/${assignment.id}`)}
                    >
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <CardTitle className="truncate">{assignment.title}</CardTitle>
                            {assignment.courseName && (
                              <CardDescription className="mt-1">{assignment.courseName}</CardDescription>
                            )}
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/assignment/${assignment.id}/edit`) }}>
                                <Pencil className="h-4 w-4 mr-2" />
                                编辑
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleArchive(assignment.id) }}>
                                <Archive className="h-4 w-4 mr-2" />
                                归档
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {assignment.deadline && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Calendar className="h-4 w-4" />
                              <span>截止: {formatDate(assignment.deadline)}</span>
                            </div>
                          )}
                          <div>
                            <div className="flex items-center justify-between text-sm mb-1">
                              <span className="text-muted-foreground">进度</span>
                              <span className="font-medium">{assignment.progress}%</span>
                            </div>
                            <div className="h-2 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary transition-all"
                                style={{ width: `${assignment.progress}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {archivedAssignments.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold mb-4">已归档</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {archivedAssignments.map((assignment) => (
                    <Card
                      key={assignment.id}
                      className="cursor-pointer hover:shadow-lg transition-shadow opacity-70"
                      onClick={() => navigate(`/assignment/${assignment.id}`)}
                    >
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <CardTitle className="truncate">{assignment.title}</CardTitle>
                            {assignment.courseName && (
                              <CardDescription className="mt-1">{assignment.courseName}</CardDescription>
                            )}
                          </div>
                          <Badge variant="secondary" className="shrink-0">
                            已归档
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {assignment.deadline && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Calendar className="h-4 w-4" />
                              <span>截止: {formatDate(assignment.deadline)}</span>
                            </div>
                          )}
                          <div>
                            <div className="flex items-center justify-between text-sm mb-1">
                              <span className="text-muted-foreground">进度</span>
                              <span className="font-medium">{assignment.progress}%</span>
                            </div>
                            <div className="h-2 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-muted-foreground transition-all"
                                style={{ width: `${assignment.progress}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建作业</DialogTitle>
            <DialogDescription>创建一个新的作业项目</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {error && (
              <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">
                {error}
              </div>
            )}
            <div>
              <label className="text-sm font-medium mb-2 block">
                标题 <span className="text-destructive">*</span>
              </label>
              <Input
                placeholder="输入作业标题"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">课程名称</label>
              <Input
                placeholder="输入课程名称（可选）"
                value={newCourseName}
                onChange={(e) => setNewCourseName(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">截止日期</label>
              <Input
                type="date"
                value={newDueAt}
                onChange={(e) => setNewDueAt(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">格式: YYYY-MM-DD（可选）</p>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">模板 Key</label>
              <Input
                placeholder="输入模板 Key（可选）"
                value={newTemplateKey}
                onChange={(e) => setNewTemplateKey(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsCreateDialogOpen(false)
              setError('')
            }}>
              取消
            </Button>
            <Button onClick={handleCreateAssignment} disabled={!newTitle.trim()}>
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
