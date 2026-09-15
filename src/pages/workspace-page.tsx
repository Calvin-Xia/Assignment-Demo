import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Archive,
  ArchiveRestore,
  Calendar,
  LayoutDashboard,
  MoreHorizontal,
  Plus,
  Trash2,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CopyButton } from '@/components/copy-button'
import { useWorkspace } from '@/hooks/use-workspaces'
import {
  useAssignments,
  useCreateAssignment,
  useDeleteAssignment,
  useUpdateAssignment,
} from '@/hooks/use-assignments'
import { ApiError } from '@/lib/api-client'
import { formatDate } from '@/lib/utils'
import { isArchived, type Assignment } from '@/types/api'

type Filter = 'active' | 'archived' | 'all'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'active', label: '进行中' },
  { id: 'archived', label: '已归档' },
  { id: 'all', label: '全部' },
]

function timestampToDateInput(ts: number | null): string {
  if (!ts) return ''
  const date = new Date(ts * 1000)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateInputToTimestamp(value: string): number | null {
  if (!value) return null
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 1000)
}

export function WorkspacePage() {
  const navigate = useNavigate()
  const { workspaceId } = useParams<{ workspaceId: string }>()

  const { data: workspace, isLoading: isWorkspaceLoading, error: workspaceError } =
    useWorkspace(workspaceId)
  const { data: assignments, isLoading: isAssignmentsLoading } = useAssignments(workspaceId)
  const createAssignment = useCreateAssignment(workspaceId ?? '')
  const updateAssignment = useUpdateAssignment(workspaceId ?? '')
  const deleteAssignment = useDeleteAssignment(workspaceId ?? '')

  const [filter, setFilter] = useState<Filter>('active')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Assignment | null>(null)

  const [form, setForm] = useState({
    title: '',
    description: '',
    courseName: '',
    deadline: '',
  })

  const resetForm = () => {
    setForm({ title: '', description: '', courseName: '', deadline: '' })
    createAssignment.reset()
    updateAssignment.reset()
  }

  const openCreate = () => {
    resetForm()
    setIsCreateOpen(true)
  }

  const openEdit = (assignment: Assignment) => {
    updateAssignment.reset()
    setForm({
      title: assignment.title,
      description: assignment.description ?? '',
      courseName: assignment.courseName ?? '',
      deadline: timestampToDateInput(assignment.deadline),
    })
    setEditing(assignment)
  }

  const handleCreate = async () => {
    if (!form.title.trim() || !workspaceId) return

    await createAssignment.mutateAsync({
      title: form.title.trim(),
      description: form.description.trim() || null,
      courseName: form.courseName.trim() || null,
      deadline: dateInputToTimestamp(form.deadline),
    })

    setIsCreateOpen(false)
    resetForm()
  }

  const handleUpdate = async () => {
    if (!editing || !form.title.trim()) return

    await updateAssignment.mutateAsync({
      id: editing.id,
      data: {
        title: form.title.trim(),
        description: form.description.trim() || null,
        courseName: form.courseName.trim() || null,
        deadline: dateInputToTimestamp(form.deadline),
      },
    })

    setEditing(null)
    resetForm()
  }

  const handleDelete = async (assignment: Assignment) => {
    if (!confirm(`确定要删除「${assignment.title}」吗？其中的所有任务、评论和资源都会被删除。`)) {
      return
    }
    await deleteAssignment.mutateAsync(assignment.id)
  }

  const handleToggleArchive = async (assignment: Assignment) => {
    await updateAssignment.mutateAsync({
      id: assignment.id,
      data: { isArchived: !isArchived(assignment) },
    })
  }

  const visibleAssignments = (assignments ?? []).filter((assignment) => {
    if (filter === 'all') return true
    return filter === 'archived' ? isArchived(assignment) : !isArchived(assignment)
  })

  if (isWorkspaceLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (workspaceError || !workspace) {
    return (
      <Card>
        <CardContent className="space-y-4 py-16 text-center">
          <p className="text-destructive">
            {workspaceError
              ? (workspaceError as ApiError).message
              : '工作空间不存在或你没有访问权限'}
          </p>
          <Button variant="outline" onClick={() => navigate('/')}>
            返回工作空间列表
          </Button>
        </CardContent>
      </Card>
    )
  }

  const isAdmin = workspace.role === 'admin'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{workspace.name}</h1>
            <Badge variant={isAdmin ? 'default' : 'secondary'}>
              {isAdmin ? '管理员' : '成员'}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <button
              type="button"
              className="flex items-center gap-1.5 hover:text-foreground"
              onClick={() => navigate(`/workspace/${workspace.id}/members`)}
            >
              <Users className="h-4 w-4" />
              {workspace.memberCount} 名成员
            </button>

            <div className="flex items-center gap-2">
              <span>邀请码</span>
              <span className="font-mono font-semibold tracking-[0.2em] text-foreground">
                {workspace.inviteCode}
              </span>
              <CopyButton value={workspace.inviteCode} label="" className="h-7 px-2" />
            </div>
          </div>
        </div>

        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          新建作业
        </Button>
      </div>

      <div className="flex gap-2">
        {FILTERS.map((item) => (
          <Button
            key={item.id}
            variant={filter === item.id ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {isAssignmentsLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : visibleAssignments.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            {filter === 'archived' ? '还没有已归档的作业' : '还没有作业，点击「新建作业」开始'}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleAssignments.map((assignment) => {
            const done = assignment.taskCounts?.done ?? 0
            const total = assignment.taskCounts?.total ?? 0
            const percent = total === 0 ? 0 : Math.round((done / total) * 100)

            return (
              <Card key={assignment.id} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle
                      className="cursor-pointer truncate text-lg hover:underline"
                      onClick={() => navigate(`/workspace/${workspace.id}/board/${assignment.id}`)}
                    >
                      {assignment.title}
                    </CardTitle>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          aria-label="作业操作"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(assignment)}>
                          编辑
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleToggleArchive(assignment)}>
                          {isArchived(assignment) ? (
                            <>
                              <ArchiveRestore className="mr-2 h-4 w-4" />
                              取消归档
                            </>
                          ) : (
                            <>
                              <Archive className="mr-2 h-4 w-4" />
                              归档
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => handleDelete(assignment)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          删除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <CardDescription className="space-y-1">
                    {assignment.courseName && <p>{assignment.courseName}</p>}
                    {assignment.deadline && (
                      <p className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        截止 {formatDate(assignment.deadline)}
                      </p>
                    )}
                  </CardDescription>
                </CardHeader>

                <CardContent className="mt-auto space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>
                        {done}/{total} 已完成
                      </span>
                      <span>{percent}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => navigate(`/workspace/${workspace.id}/board/${assignment.id}`)}
                  >
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    打开看板
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* 新建 / 编辑作业 */}
      <Dialog
        open={isCreateOpen || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false)
            setEditing(null)
            resetForm()
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? '编辑作业' : '新建作业'}</DialogTitle>
            <DialogDescription>
              {editing ? '修改作业信息。' : '创建一个新的作业项目。'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="mb-2 block text-sm font-medium">标题</label>
              <Input
                placeholder="例如：软件工程课程设计"
                value={form.title}
                maxLength={200}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">课程名称</label>
              <Input
                placeholder="可选"
                value={form.courseName}
                maxLength={100}
                onChange={(e) => setForm({ ...form, courseName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">截止日期</label>
              <Input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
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

            {(createAssignment.error || updateAssignment.error) && (
              <p className="text-sm text-destructive">
                {((createAssignment.error ?? updateAssignment.error) as ApiError).message}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateOpen(false)
                setEditing(null)
                resetForm()
              }}
            >
              取消
            </Button>
            <Button
              onClick={editing ? handleUpdate : handleCreate}
              disabled={
                !form.title.trim() ||
                createAssignment.isPending ||
                updateAssignment.isPending
              }
            >
              {(createAssignment.isPending || updateAssignment.isPending) ? '保存中...' : '保存'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
