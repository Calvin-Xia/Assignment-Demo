import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, MoreHorizontal, Calendar, Trash2, ExternalLink } from 'lucide-react'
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
import { formatDate, generateAvatarColor, getInitials } from '@/lib/utils'
import { TaskStatus } from '@/types/api'
import { TaskDetailDialog } from '@/components/task-detail-dialog'

export function BoardPage() {
  const navigate = useNavigate()
  const { assignmentId } = useParams<{ assignmentId: string }>()
  const { assignments, createAssignment, deleteAssignment } = useAssignments()
  const { tasks, createTask, updateTaskStatus, deleteTask } = useTasks(assignmentId)
  const { currentMember, getAllMembers } = useMember()
  
  const [members, setMembers] = useState<Member[]>([])
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [isCreateAssignmentOpen, setIsCreateAssignmentOpen] = useState(false)
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false)
  const [newAssignmentTitle, setNewAssignmentTitle] = useState('')
  const [newAssignmentDesc, setNewAssignmentDesc] = useState('')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskDesc, setNewTaskDesc] = useState('')
  const [newTaskAssignee, setNewTaskAssignee] = useState('')
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

  useEffect(() => {
    getAllMembers().then(setMembers)
  }, [])

  useEffect(() => {
    if (assignmentId && assignments.length > 0) {
      const assignment = assignments.find(a => a.id === assignmentId)
      if (assignment) {
        setSelectedAssignment(assignment)
      }
    }
  }, [assignmentId, assignments])

  const handleCreateAssignment = async () => {
    if (!newAssignmentTitle.trim() || !currentMember) return
    
    await createAssignment({
      title: newAssignmentTitle.trim(),
      description: newAssignmentDesc.trim() || undefined,
      createdBy: currentMember.id,
    })
    
    setNewAssignmentTitle('')
    setNewAssignmentDesc('')
    setIsCreateAssignmentOpen(false)
  }

  const handleCreateTask = async () => {
    if (!newTaskTitle.trim() || !selectedAssignment) return
    
    await createTask({
      assignmentId: selectedAssignment.id,
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim() || undefined,
      assigneeId: newTaskAssignee || undefined,
    })
    
    setNewTaskTitle('')
    setNewTaskDesc('')
    setNewTaskAssignee('')
    setIsCreateTaskOpen(false)
  }

  const handleDeleteAssignment = async (id: string) => {
    if (confirm('确定要删除这个作业吗？相关的所有任务也会被删除。')) {
      await deleteAssignment(id)
      if (selectedAssignment?.id === id) {
        setSelectedAssignment(null)
      }
    }
  }

  const handleDeleteTask = async (id: string) => {
    if (confirm('确定要删除这个任务吗？')) {
      await deleteTask(id)
    }
  }

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('taskId', taskId)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDrop = async (e: React.DragEvent, status: string) => {
    e.preventDefault()
    const taskId = e.dataTransfer.getData('taskId')
    if (taskId) {
      await updateTaskStatus(taskId, status)
    }
  }

  const getTasksByStatus = (status: string) => {
    return tasks.filter(t => t.status === status).sort((a, b) => a.order - b.order)
  }

  const getMemberById = (id: string | null | undefined) => {
    return members.find(m => m.id === id)
  }

  const columns = [
    { id: 'todo', title: '待办', status: TaskStatus.TODO, color: 'bg-slate-500' },
    { id: 'in_progress', title: '进行中', status: TaskStatus.IN_PROGRESS, color: 'bg-blue-500' },
    { id: 'review', title: '审核中', status: TaskStatus.REVIEW, color: 'bg-amber-500' },
    { id: 'done', title: '已完成', status: TaskStatus.DONE, color: 'bg-green-500' },
  ]

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/workspace')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-semibold">
                {selectedAssignment ? selectedAssignment.title : '选择作业'}
              </h1>
              {selectedAssignment?.description && (
                <p className="text-sm text-muted-foreground">{selectedAssignment.description}</p>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {selectedAssignment && (
              <>
                <Button variant="outline" onClick={() => navigate(`/assignment/${selectedAssignment.id}`)}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  详细页面
                </Button>
                <Button onClick={() => setIsCreateTaskOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  新建任务
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex h-[calc(100vh-73px)]">
        <aside className="w-80 border-r bg-card overflow-y-auto">
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">作业列表</h2>
              <Button variant="ghost" size="sm" onClick={() => setIsCreateAssignmentOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="space-y-2">
              {assignments.map((assignment) => (
                <div
                  key={assignment.id}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedAssignment?.id === assignment.id
                      ? 'bg-primary/10 border-primary'
                      : 'hover:bg-accent'
                  }`}
                  onClick={() => setSelectedAssignment(assignment)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{assignment.title}</p>
                      {assignment.deadline && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(assignment.deadline)}
                        </p>
                      )}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleDeleteAssignment(assignment.id)} className="text-destructive">
                          <Trash2 className="h-4 w-4 mr-2" />
                          删除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
              
              {assignments.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">
                  还没有作业，点击 + 创建一个
                </p>
              )}
            </div>
          </div>
        </aside>

        <main className="flex-1 overflow-x-auto bg-muted/30">
          {selectedAssignment ? (
            <div className="flex gap-4 p-6 min-w-max">
              {columns.map((column) => (
                <div
                  key={column.id}
                  className="w-80 flex-shrink-0"
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, column.status)}
                >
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
                          className="cursor-move hover:shadow-md transition-shadow"
                          draggable
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          onClick={() => setSelectedTaskId(task.id)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between mb-2">
                              <p className="font-medium">{task.title}</p>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => e.stopPropagation()}>
                                    <MoreHorizontal className="h-3 w-3" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id) }} className="text-destructive">
                                    <Trash2 className="h-4 w-4 mr-2" />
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
                            
                            <div className="flex items-center justify-between">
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
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <p className="text-muted-foreground mb-4">选择一个作业开始协作</p>
                <Button onClick={() => setIsCreateAssignmentOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  创建新作业
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>

      <Dialog open={isCreateAssignmentOpen} onOpenChange={setIsCreateAssignmentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建作业</DialogTitle>
            <DialogDescription>创建一个新的作业项目</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium mb-2 block">标题</label>
              <Input
                placeholder="输入作业标题"
                value={newAssignmentTitle}
                onChange={(e) => setNewAssignmentTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">描述</label>
              <Textarea
                placeholder="输入作业描述（可选）"
                value={newAssignmentDesc}
                onChange={(e) => setNewAssignmentDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateAssignmentOpen(false)}>
              取消
            </Button>
            <Button onClick={handleCreateAssignment} disabled={!newAssignmentTitle.trim()}>
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
