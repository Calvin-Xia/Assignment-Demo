import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Download,
  ExternalLink,
  File as FileIcon,
  Link as LinkIcon,
  MessageSquare,
  Paperclip,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { useUpdateTask, useDeleteTask } from '@/hooks/use-tasks'
import {
  useComments,
  useCreateComment,
  useDeleteComment,
} from '@/hooks/use-comments'
import {
  useResources,
  useCreateLinkResource,
  useUploadResource,
  useDeleteResource,
  useDownloadResource,
} from '@/hooks/use-resources'
import { useWorkspaceMembers } from '@/hooks/use-workspaces'
import { useAuth } from '@/contexts/auth-context'
import { ApiError } from '@/lib/api-client'
import { formatDate, formatDateTime, generateAvatarColor, getInitials } from '@/lib/utils'
import {
  MAX_UPLOAD_BYTES,
  TaskStatus,
  type Resource,
  type Task,
  type TaskStatusType,
} from '@/types/api'

interface TaskDetailDialogProps {
  task: Task | null
  workspaceId: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}

const STATUS_OPTIONS: { value: TaskStatusType; label: string; color: string }[] = [
  { value: TaskStatus.TODO, label: '待办', color: 'bg-slate-500' },
  { value: TaskStatus.IN_PROGRESS, label: '进行中', color: 'bg-blue-500' },
  { value: TaskStatus.REVIEW, label: '审核中', color: 'bg-amber-500' },
  { value: TaskStatus.DONE, label: '已完成', color: 'bg-green-500' },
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

function formatFileSize(bytes: number | null): string {
  if (!bytes) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function TaskDetailDialog({
  task,
  workspaceId,
  open,
  onOpenChange,
}: TaskDetailDialogProps) {
  const taskId = task?.id
  const { data: members } = useWorkspaceMembers(workspaceId)
  const { user } = useAuth()

  const updateTask = useUpdateTask(task?.assignmentId)
  const deleteTask = useDeleteTask(task?.assignmentId)

  const { data: resources, isLoading: isResourcesLoading } = useResources(taskId, open)
  const { data: comments, isLoading: isCommentsLoading } = useComments(taskId, open)

  const createLink = useCreateLinkResource(taskId ?? '')
  const uploadResource = useUploadResource(taskId ?? '')
  const deleteResource = useDeleteResource(taskId ?? '')
  const downloadResource = useDownloadResource()

  const createComment = useCreateComment(taskId ?? '')
  const deleteComment = useDeleteComment(taskId ?? '')

  const [isEditing, setIsEditing] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState({
    title: '',
    description: '',
    status: TaskStatus.TODO as TaskStatusType,
    assigneeId: '',
    dueAt: '',
  })

  const [linkForm, setLinkForm] = useState({ name: '', url: '' })
  const [commentContent, setCommentContent] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 任务数据来自 react-query 缓存，每次打开或外部更新后同步到表单
  useEffect(() => {
    if (!task) return
    setForm({
      title: task.title,
      description: task.description ?? '',
      status: task.status,
      assigneeId: task.assigneeId ?? '',
      dueAt: timestampToDateInput(task.dueAt),
    })
    setIsEditing(false)
    setShowDeleteConfirm(false)
    setError(null)
  }, [task?.id, open]) // eslint-disable-line react-hooks/exhaustive-deps

  const runAction = async (action: () => Promise<unknown>, fallbackMessage: string) => {
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : fallbackMessage)
    }
  }

  const handleSave = () =>
    runAction(async () => {
      if (!task || !form.title.trim()) return

      await updateTask.mutateAsync({
        id: task.id,
        data: {
          title: form.title.trim(),
          description: form.description.trim() || null,
          status: form.status,
          assigneeId: form.assigneeId || null,
          dueAt: dateInputToTimestamp(form.dueAt),
        },
      })
      setIsEditing(false)
    }, '保存失败')

  const handleDeleteTask = () =>
    runAction(async () => {
      if (!task) return
      await deleteTask.mutateAsync(task.id)
      onOpenChange(false)
    }, '删除失败')

  const handleAddLink = () =>
    runAction(async () => {
      if (!taskId || !linkForm.name.trim() || !linkForm.url.trim()) return

      let url = linkForm.url.trim()
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`

      await createLink.mutateAsync({ name: linkForm.name.trim(), url })
      setLinkForm({ name: '', url: '' })
    }, '添加链接失败')

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // 允许重复选择同一个文件
    event.target.value = ''
    if (!file) return

    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`文件大小不能超过 ${MAX_UPLOAD_BYTES / 1024 / 1024} MB`)
      return
    }

    runAction(() => uploadResource.mutateAsync(file), '上传失败')
  }

  const handleAddComment = () =>
    runAction(async () => {
      if (!commentContent.trim()) return
      await createComment.mutateAsync(commentContent.trim())
      setCommentContent('')
    }, '添加评论失败')

  const handleResourceClick = (resource: Resource) => {
    if (resource.type === 'file') {
      runAction(() => downloadResource.mutateAsync(resource), '下载失败')
    } else if (resource.url) {
      window.open(resource.url, '_blank', 'noopener,noreferrer')
    }
  }

  const statusInfo = STATUS_OPTIONS.find((option) => option.value === task?.status)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        {!task ? (
          <div className="py-12 text-center text-muted-foreground">任务不存在或已被删除</div>
        ) : (
          <>
            <DialogHeader>
              <div className="flex items-start justify-between gap-2 pr-8">
                {isEditing ? (
                  <Input
                    value={form.title}
                    maxLength={200}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="text-lg font-semibold"
                    placeholder="任务标题"
                  />
                ) : (
                  <DialogTitle className="text-left">{task.title}</DialogTitle>
                )}
              </div>

              <div className="mt-1 flex items-center gap-2">
                {statusInfo && (
                  <Badge variant="secondary" className="gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${statusInfo.color}`} />
                    {statusInfo.label}
                  </Badge>
                )}
                <DialogDescription>创建于 {formatDateTime(task.createdAt)}</DialogDescription>
              </div>
            </DialogHeader>

            {error && (
              <div className="flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* 任务详情 */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  任务详情
                </h3>
                {isEditing ? (
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
                      <X className="mr-1 h-4 w-4" />
                      取消
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={!form.title.trim() || updateTask.isPending}
                    >
                      <Save className="mr-1 h-4 w-4" />
                      {updateTask.isPending ? '保存中...' : '保存'}
                    </Button>
                  </div>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                    编辑
                  </Button>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">描述</label>
                    <Textarea
                      rows={3}
                      value={form.description}
                      placeholder="输入任务描述（可选）"
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">状态</label>
                      <Select
                        value={form.status}
                        onValueChange={(value) =>
                          setForm({ ...form, status: value as TaskStatusType })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium">分配给</label>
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
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">截止日期</label>
                    <Input
                      type="date"
                      value={form.dueAt}
                      onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {task.description ? (
                    <p className="whitespace-pre-wrap text-sm">{task.description}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">暂无描述</p>
                  )}

                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">分配给:</span>
                      {task.assignee ? (
                        <span className="flex items-center gap-1.5">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white ${generateAvatarColor(
                              task.assignee.nickname,
                            )}`}
                          >
                            {getInitials(task.assignee.nickname)}
                          </span>
                          {task.assignee.nickname}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">未分配</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">截止:</span>
                      <span>{task.dueAt ? formatDate(task.dueAt) : '未设置'}</span>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* 资源 */}
            <section className="space-y-3">
              <h3 className="flex items-center text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                资源
                <Badge variant="secondary" className="ml-2">
                  {resources?.length ?? 0}
                </Badge>
              </h3>

              {isResourcesLoading ? (
                <p className="text-sm text-muted-foreground">加载中...</p>
              ) : (resources ?? []).length > 0 ? (
                <div className="space-y-2">
                  {(resources ?? []).map((resource) => (
                    <div
                      key={resource.id}
                      className="group flex items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-2"
                    >
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        onClick={() => handleResourceClick(resource)}
                      >
                        {resource.type === 'file' ? (
                          <FileIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <LinkIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate text-sm text-primary hover:underline">
                          {resource.name}
                        </span>
                        {resource.type === 'file' ? (
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {formatFileSize(resource.fileSize)}
                          </span>
                        ) : (
                          <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                        )}
                      </button>

                      <div className="flex shrink-0 items-center">
                        {resource.type === 'file' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            aria-label="下载"
                            onClick={() => handleResourceClick(resource)}
                          >
                            <Download className="h-3 w-3" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100"
                          aria-label="删除资源"
                          onClick={() =>
                            runAction(
                              () => deleteResource.mutateAsync(resource.id),
                              '删除资源失败',
                            )
                          }
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">还没有资源</p>
              )}

              <div className="flex flex-wrap gap-2">
                <Input
                  placeholder="名称"
                  className="min-w-[8rem] flex-1"
                  value={linkForm.name}
                  onChange={(e) => setLinkForm({ ...linkForm, name: e.target.value })}
                />
                <Input
                  placeholder="链接 URL"
                  className="min-w-[10rem] flex-[2]"
                  value={linkForm.url}
                  onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddLink()}
                />
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="添加链接"
                  onClick={handleAddLink}
                  disabled={!linkForm.name.trim() || !linkForm.url.trim() || createLink.isPending}
                >
                  <Plus className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadResource.isPending}
                >
                  <Paperclip className="mr-1 h-4 w-4" />
                  {uploadResource.isPending ? '上传中...' : '上传文件'}
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileSelected}
                />
              </div>
            </section>

            {/* 评论 */}
            <section className="space-y-3">
              <h3 className="flex items-center text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                评论
                <Badge variant="secondary" className="ml-2">
                  {comments?.length ?? 0}
                </Badge>
              </h3>

              {isCommentsLoading ? (
                <p className="text-sm text-muted-foreground">加载中...</p>
              ) : (comments ?? []).length > 0 ? (
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {(comments ?? []).map((comment) => (
                    <div key={comment.id} className="group rounded-md bg-muted/50 px-3 py-2">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white ${generateAvatarColor(
                              comment.author.nickname,
                            )}`}
                          >
                            {getInitials(comment.author.nickname)}
                          </span>
                          <span className="text-xs font-medium">
                            {comment.author.nickname}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(comment.createdAt)}
                          </span>
                        </div>

                        {user?.id === comment.userId && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 opacity-0 transition-opacity group-hover:opacity-100"
                            aria-label="删除评论"
                            onClick={() =>
                              runAction(
                                () => deleteComment.mutateAsync(comment.id),
                                '删除评论失败',
                              )
                            }
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap text-sm">{comment.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">还没有评论</p>
              )}

              <div className="flex gap-2">
                <Textarea
                  rows={2}
                  className="flex-1"
                  placeholder="写下你的评论...（Enter 发送，Shift+Enter 换行）"
                  value={commentContent}
                  onChange={(e) => setCommentContent(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleAddComment()
                    }
                  }}
                />
                <Button
                  variant="outline"
                  size="icon"
                  className="self-end"
                  aria-label="发送评论"
                  onClick={handleAddComment}
                  disabled={!commentContent.trim() || createComment.isPending}
                >
                  <MessageSquare className="h-4 w-4" />
                </Button>
              </div>
            </section>

            <div className="border-t pt-2">
              {showDeleteConfirm ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive/10 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                    <span className="text-sm text-destructive">
                      确定要删除这个任务吗？此操作不可撤销。
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(false)}>
                      取消
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleDeleteTask}
                      disabled={deleteTask.isPending}
                    >
                      {deleteTask.isPending ? '删除中...' : '删除'}
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 className="mr-1 h-4 w-4" />
                  删除任务
                </Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
