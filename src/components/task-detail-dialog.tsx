import { useState, useEffect, useCallback } from 'react'
import { Trash2, Link, MessageSquare, Plus, ExternalLink, Save, X, AlertTriangle } from 'lucide-react'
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
import { useTasks } from '@/hooks/use-tasks'
import { useMember } from '@/hooks/use-member'
import type { Task, Resource, Comment, Member } from '@/types/api'
import { TaskStatus } from '@/types/api'
import { formatDate, formatDateTime, generateAvatarColor, getInitials } from '@/lib/utils'

interface TaskDetailDialogProps {
  taskId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onTaskDeleted?: () => void
  onTaskUpdated?: () => void
}

const statusOptions = [
  { value: TaskStatus.TODO, label: '待办', color: 'bg-slate-500' },
  { value: TaskStatus.IN_PROGRESS, label: '进行中', color: 'bg-blue-500' },
  { value: TaskStatus.REVIEW, label: '审核中', color: 'bg-amber-500' },
  { value: TaskStatus.DONE, label: '已完成', color: 'bg-green-500' },
]

export function TaskDetailDialog({
  taskId,
  open,
  onOpenChange,
  onTaskDeleted,
  onTaskUpdated,
}: TaskDetailDialogProps) {
  const { updateTask, updateTaskStatus, deleteTask, addResource, removeResource, addComment, removeComment } =
    useTasks()
  const { currentMember, getAllMembers } = useMember()

  const [task, setTask] = useState<Task | null>(null)
  const [resources, setResources] = useState<Resource[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editStatus, setEditStatus] = useState<string>('')
  const [editAssigneeId, setEditAssigneeId] = useState<string>('')
  const [editDueAt, setEditDueAt] = useState<string>('')

  const [newResourceName, setNewResourceName] = useState('')
  const [newResourceUrl, setNewResourceUrl] = useState('')
  const [newCommentContent, setNewCommentContent] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadTaskDetails = useCallback(async (id: string) => {
    setIsLoading(true)
    setError(null)
    try {
      const result = await window.api.getTaskById(id)
      if (result) {
        setTask(result.task)
        setResources(result.resources)
        setComments(result.comments)
        setEditTitle(result.task.title)
        setEditDescription(result.task.description ?? '')
        setEditStatus(result.task.status)
        setEditAssigneeId(result.task.assigneeId ?? '')
        setEditDueAt(result.task.dueAt ? timestampToDateInput(result.task.dueAt) : '')
      } else {
        setError('任务不存在')
      }
    } catch (err) {
      setError('加载任务详情失败')
      console.error('Failed to load task details:', err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const loadMembers = useCallback(async () => {
    try {
      const allMembers = await getAllMembers()
      setMembers(allMembers)
    } catch (err) {
      console.error('Failed to load members:', err)
    }
  }, [getAllMembers])

  useEffect(() => {
    if (open && taskId) {
      loadTaskDetails(taskId)
      loadMembers()
      setIsEditing(false)
      setShowDeleteConfirm(false)
      setError(null)
    }
  }, [open, taskId, loadTaskDetails, loadMembers])

  const timestampToDateInput = (ts: number): string => {
    const date = new Date(ts * 1000)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const dateInputToTimestamp = (dateStr: string): number | null => {
    if (!dateStr) return null
    const date = new Date(dateStr)
    return Math.floor(date.getTime() / 1000)
  }

  const handleSaveTask = async () => {
    if (!task || !editTitle.trim()) return

    try {
      const updated = await updateTask(task.id, {
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
        assigneeId: editAssigneeId || null,
        dueAt: dateInputToTimestamp(editDueAt),
      })

      if (editStatus !== task.status) {
        await updateTaskStatus(task.id, editStatus)
      }

      setTask(updated)
      setIsEditing(false)
      onTaskUpdated?.()
      if (taskId) loadTaskDetails(taskId)
    } catch (err) {
      setError('保存失败')
      console.error('Failed to save task:', err)
    }
  }

  const handleCancelEdit = () => {
    if (task) {
      setEditTitle(task.title)
      setEditDescription(task.description ?? '')
      setEditStatus(task.status)
      setEditAssigneeId(task.assigneeId ?? '')
      setEditDueAt(task.dueAt ? timestampToDateInput(task.dueAt) : '')
    }
    setIsEditing(false)
  }

  const handleDeleteTask = async () => {
    if (!task) return
    try {
      await deleteTask(task.id)
      onTaskDeleted?.()
      onOpenChange(false)
    } catch (err) {
      setError('删除失败')
      console.error('Failed to delete task:', err)
    }
  }

  const handleAddResource = async () => {
    if (!task || !newResourceName.trim() || !newResourceUrl.trim()) return

    try {
      let url = newResourceUrl.trim()
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url
      }

      const resource = await addResource(task.id, newResourceName.trim(), url, 'link')
      setResources((prev) => [...prev, resource])
      setNewResourceName('')
      setNewResourceUrl('')
    } catch (err) {
      setError('添加资源失败')
      console.error('Failed to add resource:', err)
    }
  }

  const handleRemoveResource = async (resourceId: string) => {
    try {
      await removeResource(resourceId)
      setResources((prev) => prev.filter((r) => r.id !== resourceId))
    } catch (err) {
      setError('删除资源失败')
      console.error('Failed to remove resource:', err)
    }
  }

  const handleAddComment = async () => {
    if (!task || !newCommentContent.trim() || !currentMember) return

    try {
      const comment = await addComment(task.id, currentMember.id, newCommentContent.trim())
      setComments((prev) => [...prev, comment])
      setNewCommentContent('')
    } catch (err) {
      setError('添加评论失败')
      console.error('Failed to add comment:', err)
    }
  }

  const handleRemoveComment = async (commentId: string) => {
    try {
      await removeComment(commentId)
      setComments((prev) => prev.filter((c) => c.id !== commentId))
    } catch (err) {
      setError('删除评论失败')
      console.error('Failed to remove comment:', err)
    }
  }

  const getMemberById = (id: string | null | undefined) => {
    return members.find((m) => m.id === id)
  }

  const getStatusInfo = (status: string) => {
    return statusOptions.find((s) => s.value === status) ?? statusOptions[0]
  }

  const statusInfo = task ? getStatusInfo(task.status) : null
  const assignee = task ? getMemberById(task.assigneeId) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : error && !task ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-destructive">{error}</p>
          </div>
        ) : task ? (
          <>
            <DialogHeader>
              <div className="flex items-start justify-between pr-8">
                {isEditing ? (
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="text-lg font-semibold"
                    placeholder="任务标题"
                  />
                ) : (
                  <DialogTitle className="text-left">{task.title}</DialogTitle>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1">
                {statusInfo && (
                  <Badge variant="secondary" className="gap-1">
                    <div className={`w-2 h-2 rounded-full ${statusInfo.color}`} />
                    {statusInfo.label}
                  </Badge>
                )}
                <DialogDescription>
                  创建于 {formatDateTime(task.createdAt)}
                </DialogDescription>
              </div>
            </DialogHeader>

            {error && (
              <div className="bg-destructive/10 text-destructive text-sm px-3 py-2 rounded-md">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  任务详情
                </h3>
                {!isEditing ? (
                  <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                    编辑
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={handleCancelEdit}>
                      <X className="h-4 w-4 mr-1" />
                      取消
                    </Button>
                    <Button size="sm" onClick={handleSaveTask} disabled={!editTitle.trim()}>
                      <Save className="h-4 w-4 mr-1" />
                      保存
                    </Button>
                  </div>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">描述</label>
                    <Textarea
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="输入任务描述（可选）"
                      rows={3}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">状态</label>
                      <Select value={editStatus} onValueChange={setEditStatus}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full ${opt.color}`} />
                                {opt.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">分配给</label>
                      <Select
                        value={editAssigneeId}
                        onValueChange={(v) => setEditAssigneeId(v === '__none__' ? '' : v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="未分配" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">未分配</SelectItem>
                          {members.map((member) => (
                            <SelectItem key={member.id} value={member.id}>
                              {member.nickname}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">截止日期</label>
                    <Input
                      type="date"
                      value={editDueAt}
                      onChange={(e) => setEditDueAt(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {task.description && (
                    <p className="text-sm text-foreground whitespace-pre-wrap">{task.description}</p>
                  )}
                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">分配给:</span>
                      {assignee ? (
                        <div className="flex items-center gap-1.5">
                          <div
                            className={`w-5 h-5 rounded-full ${generateAvatarColor(assignee.nickname)} flex items-center justify-center text-white text-[10px]`}
                          >
                            {getInitials(assignee.nickname)}
                          </div>
                          <span>{assignee.nickname}</span>
                        </div>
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
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                资源链接
                <Badge variant="secondary" className="ml-2">
                  {resources.length}
                </Badge>
              </h3>

              {resources.length > 0 && (
                <div className="space-y-2">
                  {resources.map((resource) => (
                    <div
                      key={resource.id}
                      className="flex items-center justify-between group px-3 py-2 rounded-md bg-muted/50"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Link className="h-4 w-4 text-muted-foreground shrink-0" />
                        <a
                          href={resource.url ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline truncate"
                        >
                          {resource.name}
                        </a>
                        <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleRemoveResource(resource.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <Input
                  placeholder="名称"
                  value={newResourceName}
                  onChange={(e) => setNewResourceName(e.target.value)}
                  className="flex-1"
                />
                <Input
                  placeholder="URL"
                  value={newResourceUrl}
                  onChange={(e) => setNewResourceUrl(e.target.value)}
                  className="flex-[2]"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddResource()
                  }}
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleAddResource}
                  disabled={!newResourceName.trim() || !newResourceUrl.trim()}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                评论
                <Badge variant="secondary" className="ml-2">
                  {comments.length}
                </Badge>
              </h3>

              {comments.length > 0 && (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {comments.map((comment) => {
                    const author = getMemberById(comment.memberId)
                    return (
                      <div key={comment.id} className="group px-3 py-2 rounded-md bg-muted/50">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            {author ? (
                              <>
                                <div
                                  className={`w-5 h-5 rounded-full ${generateAvatarColor(author.nickname)} flex items-center justify-center text-white text-[10px]`}
                                >
                                  {getInitials(author.nickname)}
                                </div>
                                <span className="text-xs font-medium">{author.nickname}</span>
                              </>
                            ) : (
                              <span className="text-xs text-muted-foreground">未知用户</span>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {formatDateTime(comment.createdAt)}
                            </span>
                          </div>
                          {currentMember?.id === comment.memberId && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => handleRemoveComment(comment.id)}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{comment.content}</p>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="flex gap-2">
                <Textarea
                  placeholder={currentMember ? '写下你的评论...' : '请先设置昵称'}
                  value={newCommentContent}
                  onChange={(e) => setNewCommentContent(e.target.value)}
                  rows={2}
                  className="flex-1"
                  disabled={!currentMember}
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
                  onClick={handleAddComment}
                  disabled={!newCommentContent.trim() || !currentMember}
                  className="self-end"
                >
                  <MessageSquare className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="pt-2 border-t">
              {showDeleteConfirm ? (
                <div className="flex items-center justify-between bg-destructive/10 px-3 py-2 rounded-md">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    <span className="text-sm text-destructive">确定要删除这个任务吗？此操作不可撤销。</span>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(false)}>
                      取消
                    </Button>
                    <Button variant="destructive" size="sm" onClick={handleDeleteTask}>
                      删除
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  删除任务
                </Button>
              )}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
