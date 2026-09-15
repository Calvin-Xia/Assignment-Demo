import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, LayoutDashboard, ListChecks, Plus, Trash2 } from 'lucide-react'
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
import { useCreateTask, useDeleteTask, useTasks } from '@/hooks/use-tasks'
import { useWorkspaceMembers } from '@/hooks/use-workspaces'
import { ApiError } from '@/lib/api-client'
import { formatDate, generateAvatarColor, getInitials } from '@/lib/utils'
import { TaskStatus, TASK_STATUS_VALUES, type Task, type TaskStatusType } from '@/types/api'

const STATUS_META: Record<TaskStatusType, { label: string; color: string }> = {
  [TaskStatus.TODO]: { label: '待办', color: 'bg-slate-500' },
  [TaskStatus.IN_PROGRESS]: { label: '进行中', color: 'bg-blue-500' },
  [TaskStatus.REVIEW]: { label: '审核中', color: 'bg-amber-500' },
  [TaskStatus.DONE]: { label: '已完成', color: 'bg-green-500' },
}

export function AssignmentPage() {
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

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<TaskStatusType | 'all'>('all')
  const [form, setForm] = useState({ title: '', description: '', assigneeId: '', dueAt: '' })

  const visibleTasks = (tasks ?? [])
    .filter((task) => statusFilter === 'all' || task.status === statusFilter)
    .sort((a, b) => {
      // 先按状态列顺序，再按列内手工排序
      const statusDelta =
        TASK_STATUS_VALUES.indexOf(a.status) - TASK_STATUS_VALUES.indexOf(b.status)
      return statusDelta !== 0 ? statusDelta : a.order - b.order
    })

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

  const counts = (tasks ?? []).reduce<Record<string, number>>((acc, task) => {
    acc[task.status] = (acc[task.status] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            aria-label="返回工作空间"
            onClick={() => navigate(`/workspace/${workspaceId}`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>

          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {assignment?.title ?? '任务列表'}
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
                onClick={() => navigate(`/workspace/${workspaceId}/board/${assignmentId}`)}
              >
                <LayoutDashboard className="h-3 w-3" />
                看板视图
              </button>
            </div>
          </div>
        </div>

        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          新建任务
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={statusFilter === 'all' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setStatusFilter('all')}
        >
          全部 ({tasks?.length ?? 0})
        </Button>
        {TASK_STATUS_VALUES.map((status) => (
          <Button
            key={status}
            variant={statusFilter === status ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter(status)}
          >
            {STATUS_META[status].label} ({counts[status] ?? 0})
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : visibleTasks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <ListChecks className="h-8 w-8 text-muted-foreground" />
            <p className="text-muted-foreground">
              {statusFilter === 'all' ? '还没有任务' : '该状态下没有任务'}
            </p>
            <Button variant="outline" onClick={() => setIsCreateOpen(true)}>
              新建任务
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {visibleTasks.map((task) => {
            const meta = STATUS_META[task.status]

            return (
              <Card
                key={task.id}
                className="cursor-pointer transition-colors hover:bg-accent/40"
                onClick={() => setSelectedTaskId(task.id)}
              >
                <CardContent className="flex flex-wrap items-center gap-4 p-4">
                  <Badge variant="secondary" className="shrink-0 gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${meta.color}`} />
                    {meta.label}
                  </Badge>

                  <div className="min-w-[12rem] flex-1">
                    <p className="font-medium">{task.title}</p>
                    {task.description && (
                      <p className="line-clamp-1 text-sm text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2 text-sm">
                    {task.assignee ? (
                      <>
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs text-white ${generateAvatarColor(
                            task.assignee.nickname,
                          )}`}
                        >
                          {getInitials(task.assignee.nickname)}
                        </span>
                        <span className="text-muted-foreground">{task.assignee.nickname}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">未分配</span>
                    )}
                  </div>

                  <div className="w-28 shrink-0 text-sm text-muted-foreground">
                    {task.dueAt ? formatDate(task.dueAt) : '-'}
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label="删除任务"
                    onClick={(event) => {
                      event.stopPropagation()
                      handleDelete(task)
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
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
            <DialogDescription>为当前作业添加一个任务。</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="mb-2 block text-sm font-medium">标题</label>
              <Input
                placeholder="例如：编写设计文档"
                value={form.title}
                maxLength={200}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">描述</label>
              <Textarea
                rows={3}
                placeholder="可选"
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
            <Button onClick={handleCreate} disabled={!form.title.trim() || createTask.isPending}>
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
