import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, ChevronLeft, ChevronRight, Calendar, Trash2, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAssignments } from '@/hooks/use-assignments'
import { useTasks } from '@/hooks/use-tasks'
import { useMember } from '@/hooks/use-member'
import type { Assignment, Member } from '@/types/api'
import { formatDate, generateAvatarColor, getInitials, calculateProgress } from '@/lib/utils'
import { TaskDetailDialog } from '@/components/task-detail-dialog'

export function AssignmentPage() {
  const navigate = useNavigate()
  const { assignmentId } = useParams<{ assignmentId: string }>()
  const { getAssignmentById } = useAssignments()
  const { tasks, createTask, moveTask, deleteTask } = useTasks(assignmentId)
  const { getAllMembers } = useMember()
  
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false)
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskDesc, setNewTaskDesc] = useState('')
  const [newTaskAssignee, setNewTaskAssignee] = useState('')
  const [newTaskDueAt, setNewTaskDueAt] = useState('')
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

  useEffect(() => {
    loadAssignment()
    loadMembers()
  }, [assignmentId])

  const loadAssignment = async () => {
    if (assignmentId) {
      const data = await getAssignmentById(assignmentId)
      setAssignment(data)
    }
  }

  const loadMembers = async () => {
    const allMembers = await getAllMembers()
    setMembers(allMembers)
  }

  const handleCreateTask = async () => {
    if (!newTaskTitle.trim() || !assignment) return
    
    await createTask({
      assignmentId: assignment.id,
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim() || undefined,
      assigneeId: newTaskAssignee || undefined,
      dueAt: newTaskDueAt ? parseDate(newTaskDueAt) : undefined,
    })
    
    setNewTaskTitle('')
    setNewTaskDesc('')
    setNewTaskAssignee('')
    setNewTaskDueAt('')
    setIsCreateTaskOpen(false)
  }

  const handleDeleteTask = async (id: string) => {
    if (confirm('确定要删除这个任务吗？')) {
      await deleteTask(id)
    }
  }

  const handleMoveTask = async (taskId: string, currentStatus: string, direction: 'left' | 'right') => {
    const statusOrder = ['todo', 'in_progress', 'review', 'done']
    const currentIndex = statusOrder.indexOf(currentStatus)
    
    if (direction === 'left' && currentIndex > 0) {
      const newStatus = statusOrder[currentIndex - 1]
      await moveTask(taskId, newStatus)
    } else if (direction === 'right' && currentIndex < statusOrder.length - 1) {
      const newStatus = statusOrder[currentIndex + 1]
      await moveTask(taskId, newStatus)
    }
  }

  const parseDate = (dateStr: string): number => {
    const date = new Date(dateStr)
    return Math.floor(date.getTime() / 1000)
  }

  const getTasksByStatus = (status: string) => {
    return tasks.filter(t => t.status === status).sort((a, b) => a.order - b.order)
  }

  const getMemberById = (id: string | null | undefined) => {
    return members.find(m => m.id === id)
  }

  const columns = [
    { id: 'todo', title: '待办', status: 'todo', color: 'bg-slate-500' },
    { id: 'doing', title: '进行中', status: 'in_progress', color: 'bg-blue-500' },
    { id: 'review', title: '审核中', status: 'review', color: 'bg-amber-500' },
    { id: 'done', title: '已完成', status: 'done', color: 'bg-green-500' },
  ]

  const progress = calculateProgress(tasks)
  const doneCount = tasks.filter(t => t.status === 'done').length

  if (!assignment) {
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
            <Button variant="ghost" size="icon" onClick={() => navigate('/workspace')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-semibold">{assignment.title}</h1>
              <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                {assignment.courseName && (
                  <span className="px-2 py-0.5 bg-primary/10 rounded text-primary">
                    {assignment.courseName}
                  </span>
                )}
                {assignment.deadline && (
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    <span>截止: {formatDate(assignment.deadline)}</span>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>{doneCount}/{tasks.length} 已完成</span>
                </div>
              </div>
            </div>
          </div>
          
          <Button onClick={() => setIsCreateTaskOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            新建任务
          </Button>
        </div>
        
        <div className="mt-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-muted-foreground">进度</span>
            <span className="font-medium">{progress}%</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-x-auto bg-muted/30 p-6">
        <div className="flex gap-4 min-w-max">
          {columns.map((column) => (
            <div key={column.id} className="w-80 flex-shrink-0">
              <div className="flex items-center gap-2 mb-3">
                <div className={`w-3 h-3 rounded-full ${column.color}`} />
                <h3 className="font-semibold">{column.title}</h3>
                <Badge variant="secondary">
                  {getTasksByStatus(column.status).length}
                </Badge>
              </div>
              
              <div className="space-y-3">
                {getTasksByStatus(column.status).map((task) => {
                  const assignee = getMemberById(task.assigneeId)
                  return (
                    <Card
                      key={task.id}
                      className="hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => setSelectedTaskId(task.id)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <p className="font-medium flex-1">{task.title}</p>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => e.stopPropagation()}>
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id) }} className="text-destructive">
                                删除
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        
                        {task.description && (
                          <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                            {task.description}
                          </p>
                        )}
                        
                        <div className="flex items-center justify-between mb-3">
                          {assignee ? (
                            <div className="flex items-center gap-2">
                              <div className={`w-6 h-6 rounded-full ${generateAvatarColor(assignee.nickname)} flex items-center justify-center text-white text-xs`}>
                                {getInitials(assignee.nickname)}
                              </div>
                              <span className="text-xs text-muted-foreground">{assignee.nickname}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">未分配</span>
                          )}
                          
                          {task.dueAt && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              <span>{formatDate(task.dueAt)}</span>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-center justify-between">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => { e.stopPropagation(); handleMoveTask(task.id, task.status, 'left') }}
                            disabled={task.status === 'todo'}
                            className="h-7 px-2"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => { e.stopPropagation(); handleMoveTask(task.id, task.status, 'right') }}
                            disabled={task.status === 'done'}
                            className="h-7 px-2"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </main>

      <Dialog open={isCreateTaskOpen} onOpenChange={setIsCreateTaskOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建任务</DialogTitle>
            <DialogDescription>为当前作业添加一个新任务</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium mb-2 block">标题</label>
              <Input
                placeholder="输入任务标题"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">描述</label>
              <Textarea
                placeholder="输入任务描述（可选）"
                value={newTaskDesc}
                onChange={(e) => setNewTaskDesc(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">分配给</label>
              <Select value={newTaskAssignee} onValueChange={setNewTaskAssignee}>
                <SelectTrigger>
                  <SelectValue placeholder="选择成员（可选）" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.nickname}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">截止日期</label>
              <Input
                type="date"
                value={newTaskDueAt}
                onChange={(e) => setNewTaskDueAt(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">格式: YYYY-MM-DD（可选）</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateTaskOpen(false)}>
              取消
            </Button>
            <Button onClick={handleCreateTask} disabled={!newTaskTitle.trim()}>
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TaskDetailDialog
        taskId={selectedTaskId}
        open={selectedTaskId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedTaskId(null)
        }}
        onTaskDeleted={() => {}}
        onTaskUpdated={() => {}}
      />
    </div>
  )
}
