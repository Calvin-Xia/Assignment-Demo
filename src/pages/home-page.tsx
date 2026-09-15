import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Copy, Hash, Plus, Users, LogIn } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  useWorkspaces,
  useCreateWorkspace,
  useJoinWorkspace,
} from '@/hooks/use-workspaces'
import { ApiError } from '@/lib/api-client'
import { formatDate } from '@/lib/utils'

export function HomePage() {
  const navigate = useNavigate()
  const { data: workspaces, isLoading, error } = useWorkspaces()
  const createWorkspace = useCreateWorkspace()
  const joinWorkspace = useJoinWorkspace()

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isJoinOpen, setIsJoinOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [createdInviteCode, setCreatedInviteCode] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const resetCreate = () => {
    setNewName('')
    setCreatedInviteCode(null)
    setCopied(false)
    createWorkspace.reset()
  }

  const handleCreate = async () => {
    if (!newName.trim()) return

    const workspace = await createWorkspace.mutateAsync(newName.trim())
    setCreatedInviteCode(workspace.inviteCode)
  }

  const handleJoin = async () => {
    if (!inviteCode.trim()) return

    const workspace = await joinWorkspace.mutateAsync(inviteCode.trim())
    setIsJoinOpen(false)
    setInviteCode('')
    navigate(`/workspace/${workspace.id}`)
  }

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // 剪贴板不可用（如非安全上下文）时静默降级，邀请码仍可在界面上看到
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">我的工作空间</h1>
          <p className="mt-1 text-muted-foreground">
            创建或加入工作空间，与小组一起协作管理作业
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIsJoinOpen(true)}>
            <LogIn className="mr-2 h-4 w-4" />
            加入工作空间
          </Button>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            创建工作空间
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-12 text-center text-destructive">
            加载工作空间失败：{(error as ApiError).message}
          </CardContent>
        </Card>
      ) : !workspaces || workspaces.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="mb-4 text-muted-foreground">还没有工作空间</p>
            <div className="flex justify-center gap-2">
              <Button variant="outline" onClick={() => setIsJoinOpen(true)}>
                用邀请码加入
              </Button>
              <Button onClick={() => setIsCreateOpen(true)}>创建第一个工作空间</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((workspace) => (
            <Card
              key={workspace.id}
              className="cursor-pointer transition-colors hover:bg-accent/50"
              onClick={() => navigate(`/workspace/${workspace.id}`)}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="truncate text-lg">{workspace.name}</CardTitle>
                  <Badge variant={workspace.role === 'admin' ? 'default' : 'secondary'}>
                    {workspace.role === 'admin' ? '管理员' : '成员'}
                  </Badge>
                </div>
                <CardDescription className="flex items-center gap-3 pt-1 text-xs">
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {workspace.memberCount} 名成员
                  </span>
                  <span>创建于 {formatDate(workspace.createdAt)}</span>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Hash className="h-3 w-3" />
                  邀请码
                  <span className="font-mono font-medium tracking-wider text-foreground">
                    {workspace.inviteCode}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 创建工作空间 */}
      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open)
          if (!open) resetCreate()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{createdInviteCode ? '工作空间已创建' : '创建工作空间'}</DialogTitle>
            <DialogDescription>
              {createdInviteCode
                ? '把邀请码发给组员，他们就能加入这个工作空间。'
                : '给工作空间起一个名字，例如「软件工程课程设计」。'}
            </DialogDescription>
          </DialogHeader>

          {createdInviteCode ? (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between rounded-lg border bg-muted/50 px-4 py-3">
                <div>
                  <p className="text-xs text-muted-foreground">邀请码</p>
                  <p className="font-mono text-2xl font-bold tracking-[0.3em]">
                    {createdInviteCode}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => handleCopy(createdInviteCode)}>
                  {copied ? (
                    <>
                      <Check className="mr-1 h-4 w-4" />
                      已复制
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1 h-4 w-4" />
                      复制
                    </>
                  )}
                </Button>
              </div>
              {createWorkspace.data && (
                <Button
                  className="w-full"
                  onClick={() => {
                    const id = createWorkspace.data!.id
                    setIsCreateOpen(false)
                    resetCreate()
                    navigate(`/workspace/${id}`)
                  }}
                >
                  进入工作空间
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="py-2">
                <label className="mb-2 block text-sm font-medium">名称</label>
                <Input
                  placeholder="输入工作空间名称"
                  value={newName}
                  maxLength={50}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                />
              </div>
              {createWorkspace.error && (
                <p className="text-sm text-destructive">
                  {(createWorkspace.error as ApiError).message}
                </p>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                  取消
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={!newName.trim() || createWorkspace.isPending}
                >
                  {createWorkspace.isPending ? '创建中...' : '创建'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 加入工作空间 */}
      <Dialog
        open={isJoinOpen}
        onOpenChange={(open) => {
          setIsJoinOpen(open)
          if (!open) {
            setInviteCode('')
            joinWorkspace.reset()
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>加入工作空间</DialogTitle>
            <DialogDescription>输入组员分享给你的 6 位邀请码。</DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <label className="mb-2 block text-sm font-medium">邀请码</label>
            <Input
              placeholder="例如 A3K9X2"
              value={inviteCode}
              maxLength={6}
              className="text-center font-mono text-lg tracking-[0.4em] uppercase"
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
            />
          </div>

          {joinWorkspace.error && (
            <p className="text-sm text-destructive">{(joinWorkspace.error as ApiError).message}</p>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsJoinOpen(false)}>
              取消
            </Button>
            <Button
              onClick={handleJoin}
              disabled={inviteCode.length !== 6 || joinWorkspace.isPending}
            >
              {joinWorkspace.isPending ? '加入中...' : '加入'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
