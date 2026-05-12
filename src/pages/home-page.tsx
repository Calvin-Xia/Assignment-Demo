import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { FilePlus, FolderOpen, History, Trash2, User, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useWorkspace } from '@/hooks/use-workspace'
import { useMember } from '@/hooks/use-member'

export function HomePage() {
  const navigate = useNavigate()
  const {
    recentWorkspaces,
    createWorkspace,
    openWorkspace,
    removeFromRecent,
  } = useWorkspace()
  
  const { nickname, deviceId, ensureMember, setNickname: setMemberNickname } = useMember()
  const [isNicknameDialogOpen, setIsNicknameDialogOpen] = useState(false)
  const [tempNickname, setTempNickname] = useState('')
  const [isInitializing, setIsInitializing] = useState(true)

  // 初始化检查
  useEffect(() => {
    const init = async () => {
      // 如果没有昵称，显示设置对话框
      if (!nickname) {
        setIsNicknameDialogOpen(true)
      }
      setIsInitializing(false)
    }
    init()
  }, [nickname])

  const handleSetNickname = async () => {
    if (!tempNickname.trim()) return
    
    await window.api.setNickname(tempNickname.trim())
    setMemberNickname(tempNickname.trim())
    setIsNicknameDialogOpen(false)
  }

  const handleCreateWorkspace = async () => {
    const path = await createWorkspace()
    if (path) {
      await ensureMember()
      navigate('/workspace')
    }
  }

  const handleOpenWorkspace = async (path?: string) => {
    const result = await openWorkspace(path)
    if (result) {
      await ensureMember()
      navigate('/workspace')
    }
  }

  const handleRemoveRecent = (e: React.MouseEvent, path: string) => {
    e.stopPropagation()
    removeFromRecent(path)
  }

  if (isInitializing) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Assignment Board</h1>
            <p className="text-muted-foreground mt-1">小组作业协作看板</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium">{nickname || '未设置昵称'}</p>
              <p className="text-xs text-muted-foreground">{deviceId.slice(0, 8)}...</p>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                setTempNickname(nickname || '')
                setIsNicknameDialogOpen(true)
              }}
            >
              <User className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={handleCreateWorkspace}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FilePlus className="h-5 w-5" />
                新建 Workspace
              </CardTitle>
              <CardDescription>创建一个新的协作空间</CardDescription>
            </CardHeader>
          </Card>

          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => handleOpenWorkspace()}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderOpen className="h-5 w-5" />
                打开 Workspace
              </CardTitle>
              <CardDescription>打开已有的 .db 文件</CardDescription>
            </CardHeader>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate('/members')}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                成员管理
              </CardTitle>
              <CardDescription>查看和管理协作成员</CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* Recent Workspaces */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              最近打开
            </CardTitle>
            <CardDescription>快速访问最近使用的工作空间</CardDescription>
          </CardHeader>
          <CardContent>
            {recentWorkspaces.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                暂无最近打开的记录
              </p>
            ) : (
              <div className="space-y-2">
                {recentWorkspaces.map((path) => (
                  <div
                    key={path}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent/50 transition-colors cursor-pointer group"
                    onClick={() => handleOpenWorkspace(path)}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-8 w-8 rounded bg-primary/10 flex items-center justify-center shrink-0">
                        <span className="text-xs font-medium text-primary">DB</span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{path.split('\\').pop()}</p>
                        <p className="text-xs text-muted-foreground truncate">{path}</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => handleRemoveRecent(e, path)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Nickname Dialog */}
      <Dialog open={isNicknameDialogOpen} onOpenChange={setIsNicknameDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>设置你的昵称</DialogTitle>
            <DialogDescription>
              这个昵称将显示给其他协作成员。你可以随时修改它。
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="输入昵称"
              value={tempNickname}
              onChange={(e) => setTempNickname(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSetNickname()}
            />
          </div>
          <DialogFooter>
            <Button onClick={handleSetNickname} disabled={!tempNickname.trim()}>
              确认
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
