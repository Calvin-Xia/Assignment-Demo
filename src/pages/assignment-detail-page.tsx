import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Archive,
  ArchiveRestore,
  Trash2,
  CheckCircle2,
  ListTodo,
  TrendingUp,
  Calendar,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAssignments } from '@/hooks/use-assignments'
import { useTasks } from '@/hooks/use-tasks'
import type { Assignment } from '@/types/api'
import { calculateProgress } from '@/lib/utils'

export function AssignmentDetailPage() {
  const navigate = useNavigate()
  const { assignmentId } = useParams<{ assignmentId: string }>()
  const { getAssignmentById, updateAssignment, deleteAssignment, archiveAssignment } =
    useAssignments()
  const { tasks } = useTasks(assignmentId)

  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [courseName, setCourseName] = useState('')
  const [deadlineStr, setDeadlineStr] = useState('')
  const [templateKey, setTemplateKey] = useState('')

  useEffect(() => {
    loadData()
  }, [assignmentId])

  const loadData = async () => {
    if (!assignmentId) return
    setIsLoading(true)
    try {
      const data = await getAssignmentById(assignmentId)
      if (data) {
        setAssignment(data)
        setTitle(data.title)
        setDescription(data.description ?? '')
        setCourseName(data.courseName ?? '')
        setDeadlineStr(data.deadline ? toDateInputValue(data.deadline) : '')
        setTemplateKey(data.templateKey ?? '')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const toDateInputValue = (timestamp: number): string => {
    const date = new Date(timestamp * 1000)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const parseDate = (dateStr: string): number => {
    const date = new Date(dateStr)
    return Math.floor(date.getTime() / 1000)
  }

  const isValidDate = (dateStr: string): boolean => {
    const regex = /^\d{4}-\d{2}-\d{2}$/
    if (!regex.test(dateStr)) return false
    const date = new Date(dateStr)
    return !isNaN(date.getTime())
  }

  const handleSave = async () => {
    if (!assignment) return
    setError('')
    setSuccess('')

    if (!title.trim()) {
      setError('标题不能为空')
      return
    }

    if (deadlineStr && !isValidDate(deadlineStr)) {
      setError('截止日期格式不正确，请使用 YYYY-MM-DD 格式')
      return
    }

    setIsSaving(true)
    try {
      const updated = await updateAssignment(assignment.id, {
        title: title.trim(),
        description: description.trim() || null,
        courseName: courseName.trim() || null,
        deadline: deadlineStr ? parseDate(deadlineStr) : null,
        templateKey: templateKey.trim() || null,
      })
      setAssignment(updated)
      setSuccess('保存成功')
      setTimeout(() => setSuccess(''), 2000)
    } catch {
      setError('保存失败，请重试')
    } finally {
      setIsSaving(false)
    }
  }

  const handleArchiveToggle = async () => {
    if (!assignment) return
    if (assignment.isArchived) {
      const updated = await updateAssignment(assignment.id, { isArchived: false })
      setAssignment(updated)
    } else {
      const updated = await archiveAssignment(assignment.id)
      setAssignment(updated)
    }
  }

  const handleDelete = async () => {
    if (!assignment) return
    try {
      await deleteAssignment(assignment.id)
      navigate('/workspace')
    } catch {
      setError('删除失败，请重试')
    }
  }

  const progress = calculateProgress(tasks)
  const doneCount = tasks.filter((t) => t.status === 'done').length
  const todoCount = tasks.filter((t) => t.status === 'todo').length
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length
  const reviewCount = tasks.filter((t) => t.status === 'review').length

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!assignment) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-background gap-4">
        <p className="text-muted-foreground">未找到作业</p>
        <Button variant="outline" onClick={() => navigate('/workspace')}>
          返回工作区
        </Button>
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
              <h1 className="text-xl font-semibold">编辑作业</h1>
              <p className="text-sm text-muted-foreground mt-1">{assignment.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleArchiveToggle}>
              {assignment.isArchived ? (
                <>
                  <ArchiveRestore className="h-4 w-4 mr-2" />
                  取消归档
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4 mr-2" />
                  归档
                </>
              )}
            </Button>
            <Button variant="destructive" onClick={() => setIsDeleteDialogOpen(true)}>
              <Trash2 className="h-4 w-4 mr-2" />
              删除
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 max-w-3xl mx-auto space-y-6">
        {assignment.isArchived && (
          <Badge variant="secondary" className="text-sm">
            此作业已归档
          </Badge>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">总任务</CardTitle>
              <ListTodo className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{tasks.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">已完成</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{doneCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">完成率</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{progress}%</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">进行中</CardTitle>
              <Calendar className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{inProgressCount + reviewCount}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-muted-foreground">整体进度</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
              <span>待办: {todoCount}</span>
              <span>进行中: {inProgressCount}</span>
              <span>审核中: {reviewCount}</span>
              <span>已完成: {doneCount}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>作业信息</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {error && (
                <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">
                  {error}
                </div>
              )}
              {success && (
                <div className="text-sm text-green-600 bg-green-50 p-3 rounded">{success}</div>
              )}
              <div>
                <label className="text-sm font-medium mb-2 block">
                  标题 <span className="text-destructive">*</span>
                </label>
                <Input
                  placeholder="输入作业标题"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">描述</label>
                <Textarea
                  placeholder="输入作业描述（可选）"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">课程名称</label>
                <Input
                  placeholder="输入课程名称（可选）"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">截止日期</label>
                <Input
                  type="date"
                  value={deadlineStr}
                  onChange={(e) => setDeadlineStr(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">格式: YYYY-MM-DD（可选）</p>
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">模板 Key</label>
                <Input
                  placeholder="输入模板 Key（可选）"
                  value={templateKey}
                  onChange={(e) => setTemplateKey(e.target.value)}
                />
              </div>
              <div className="flex justify-end pt-2">
                <Button onClick={handleSave} disabled={isSaving}>
                  <Save className="h-4 w-4 mr-2" />
                  {isSaving ? '保存中...' : '保存修改'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>
              确定要删除作业「{assignment.title}」吗？此操作不可撤销，该作业下的所有任务也将被删除。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
