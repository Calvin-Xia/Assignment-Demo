import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, ListChecks, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TaskDetailDialog } from '@/components/task-detail-dialog'
import { useAssignment } from '@/hooks/use-assignments'
import { useCreateTask, useDeleteTask, useMoveTask, useTasks } from '@/hooks/use-tasks'
import { useWorkspaceMembers } from '@/hooks/use-workspaces'
import { ApiError } from '@/lib/api-client'
import { formatDate, generateAvatarColor, getInitials } from '@/lib/utils'
import { TaskStatus, type Task, type TaskStatusType } from '@/types/api'

const COLUMNS: { status: TaskStatusType; title: string; color: string }[] = [
  { status: TaskStatus.TODO, title: '待办', color: 'bg-slate-500' },
  { status: TaskStatus.IN_PROGRESS, title: '进行中', color: 'bg-blue-500' },
  { status: TaskStatus.REVIEW, title: '审核中', color: 'bg-amber-500' },
  { status: TaskStatus.DONE, title: '已完成', color: 'bg-green-500' },
]

export function BoardPage() {
  const navigate = useNavigate()
  const { workspaceId, assignmentId } = useParams<{
    workspaceId: string
    assignmentId: string
  }>()

  const { data: assignment } = useAssignment(assignmentId)
  const { data: tasks, isLoading } = useTasks(assignmentId)
  const { data: members } = useWorkspaceMembers(workspaceId)
  const createTask = useCreateTask(assignmentId ?? '')
  const deleteTask = useDeleteTask(assignmentId)
  const moveTask = useMoveTask(assignmentId ?? '')

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<{ status: TaskStatusType; index: number } | null>(
    null,
  )
  // 拖拽结束后浏览器仍会派发 click，用这个标记抑制误触发的详情弹窗
  const justDragged = useRef(false)

  const [form, setForm] = useState({ title: '', description: '', assigneeId: '', dueAt: '' })

  const columnTasks = (status: TaskStatusType) =>
    (tasks ?? [])
      .filter((task) => task.status === status)
      .sort((a, b) => a.order - b.order)

  const resetForm = () => {
    setForm({ title: '', description: '', assigneeId: '', dueAt: '' })
    createTask.reset()
  }

  const handleCreate = async () => {
    if (!form.title.trim() || !assignmentId) return

    await createTask.mutateAsync({
      title: form.title.trim(),
      description: form.description.trim() || null,
      assigneeId: form.assigneeId || null,
      dueAt: form.dueAt ? Math.floor(Date.parse(form.dueAt) / 1000) : null,
    })

    setIsCreateOpen(false)
    resetForm()
  }

  const handleDelete = async (task: Task) => {
    if (!confirm(`确定要删除任务「${task.title}」吗？`)) return
    await deleteTask.mutateAsync(task.id)
  }

  const handleDragStart = (event: React.DragEvent, task: Task) => {
    justDragged.current = true
    setDraggingId(task.id)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', task.id)
  }

  const handleDragEnd = () => {
    setDraggingId(null)
    setDropTarget(null)
    // 让本次拖拽产生的 click 被忽略后再复位
    setTimeout(() => {
      justDragged.current = false
    }, 0)
  }

  const handleDropAt = async (
    event: React.DragEvent,
    status: TaskStatusType,
    index: number,
  ) => {
    event.preventDefault()
    event.stopPropagation()

    const taskId = event.dataTransfer.getData('text/plain') || draggingId
    setDropTarget(null)
    setDraggingId(null)
    if (!taskId) return

    await moveTask(taskId, status, index)
  }

  const handleCardClick = (taskId: string) => {
    if (justDragged.current) return
    setSelectedTaskId(taskId)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/workspace/${workspaceId}`)}
            aria-label="返回工作空间"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>

          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {assignment?.title ?? '看板'}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              {assignment?.courseName && <span>{assignment.courseName}</span>}
              {assignment?.deadline && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  截止 {formatDate(assignment.deadline)}
                </span>
              )}
              <button
                type="button"
                className="flex items-center gap-1 hover:text-foreground"
                onClick={() =>
                  navigate(`/workspace/${workspaceId}/assignment/${assignmentId}`)
                }
              >
                <ListChecks className="h-3 w-3" />
                列表视图
              </button>
            </div>
          </div>
        </div>

        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          新建任务
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((column) => {
            const items = columnTasks(column.status)

            return (
              <div
                key={column.status}
                data-testid={`column-${column.status}`}
                className="flex flex-col rounded-lg bg-muted/40 p-3"
                onDragOver={(event) => {
                  event.preventDefault()
                  setDropTarget({ status: column.status, index: items.length })
                }}
                onDrop={(event) => handleDropAt(event, column.status, items.length)}
              >
                <div className="mb-3 flex items-center gap-2">
                  <div className={`h-3 w-3 rounded-full ${column.color}`} />
                  <h3 className="font-semibold">{column.title}</h3>
                  <Badge variant="secondary">{items.length}</Badge>
                </div>

                <div className="min-h-[120px] space-y-3">
                  {items.map((task, index) => (
                    <div key={task.id}>
                      {dropTarget?.status === column.status && dropTarget.index === index && (
                        <div className="mb-3 h-0.5 rounded bg-primary" />
                      )}

                      <div
                        onDragOver={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          setDropTarget({ status: column.status, index })
                        }}
                        onDrop={(event) => handleDropAt(event, column.status, index)}
                      >
                        <Card
                          draggable
                          data-testid="task-card"
                          onDragStart={(event) => handleDragStart(event, task)}
                          onDragEnd={handleDragEnd}
                          onClick={() => handleCardClick(task.id)}
                          className={`cursor-grab transition-shadow hover:shadow-md active:cursor-grabbing ${
                            draggingId === task.id ? 'opacity-50' : ''
                          }`}
                        >
                          <CardContent className="space-y-2 p-3">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium leading-snug">{task.title}</p>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                                aria-label="删除任务"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleDelete(task)
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>

                            {task.description && (
                              <p className="line-clamp-2 text-xs text-muted-foreground">
                                {task.description}
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-2 text-xs">
                              {task.assignee ? (
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] text-white ${generateAvatarColor(
                                      task.assignee.nickname,
                                    )}`}
                                  >
                                    {getInitials(task.assignee.nickname)}
                                  </span>
                                  <span className="truncate text-muted-foreground">
                                    {task.assignee.nickname}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-muted-foreground">未分配</span>
                              )}

                              {task.dueAt && (
                                <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
                                  <Calendar className="h-3 w-3" />
                                  {formatDate(task.dueAt)}
                                </span>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  ))}

                  {items.length === 0 && (
                    <div
                      className={`rounded-md border border-dashed py-8 text-center text-xs text-muted-foreground ${
                        dropTarget?.status === column.status ? 'border-primary' : ''
                      }`}
                    >
                      拖拽任务到这里
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open)
          if (!open) resetForm()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建任务</DialogTitle>
            <DialogDescription>任务会出现在「待办」列的最下方。</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="mb-2 block text-sm font-medium">标题</label>
              <Input
                placeholder="例如：需求分析"
                value={form.title}
                maxLength={200}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">描述</label>
              <Textarea
                placeholder="可选"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">分配给</label>
                <Select
                  value={form.assigneeId || '__none__'}
                  onValueChange={(value) =>
                    setForm({ ...form, assigneeId: value === '__none__' ? '' : value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="未分配" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">未分配</SelectItem>
                    {(members ?? []).map((member) => (
                      <SelectItem key={member.userId} value={member.userId}>
                        {member.nickname}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium">截止日期</label>
                <Input
                  type="date"
                  value={form.dueAt}
                  onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                />
              </div>
            </div>

            {createTask.error && (
              <p className="text-sm text-destructive">{(createTask.error as ApiError).message}</p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
              取消
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!form.title.trim() || createTask.isPending}
            >
              {createTask.isPending ? '创建中...' : '创建'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TaskDetailDialog
        task={(tasks ?? []).find((task) => task.id === selectedTaskId) ?? null}
        workspaceId={workspaceId}
        open={selectedTaskId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedTaskId(null)
        }}
      />
    </div>
  )
}
