import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, RefreshCw, Trash2, UserMinus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CopyButton } from '@/components/copy-button'
import {
  useWorkspace,
  useWorkspaceMembers,
  useRegenerateInvite,
  useRemoveMember,
} from '@/hooks/use-workspaces'
import { useAuth } from '@/contexts/auth-context'
import { ApiError } from '@/lib/api-client'
import { formatDate, generateAvatarColor, getInitials } from '@/lib/utils'

export function MembersPage() {
  const navigate = useNavigate()
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { user } = useAuth()

  const { data: workspace } = useWorkspace(workspaceId)
  const { data: members, isLoading, error } = useWorkspaceMembers(workspaceId)
  const regenerate = useRegenerateInvite(workspaceId ?? '')
  const removeMember = useRemoveMember(workspaceId ?? '')

  const isAdmin = workspace?.role === 'admin'

  const handleRemove = async (memberId: string, nickname: string) => {
    if (!confirm(`确定要把「${nickname}」移出这个工作空间吗？`)) return
    await removeMember.mutateAsync(memberId)
  }

  return (
    <div className="space-y-6">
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
          <h1 className="text-2xl font-bold tracking-tight">成员管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {workspace?.name ?? '工作空间'}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">邀请码</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-lg border bg-muted/50 px-4 py-2 font-mono text-xl font-bold tracking-[0.3em]">
              {workspace?.inviteCode ?? '------'}
            </span>
            {workspace && <CopyButton value={workspace.inviteCode} />}
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (
                    confirm('重置后旧邀请码立即失效，已加入的成员不受影响。确定重置吗？')
                  ) {
                    regenerate.mutate()
                  }
                }}
                disabled={regenerate.isPending}
              >
                <RefreshCw className="mr-1 h-4 w-4" />
                {regenerate.isPending ? '重置中...' : '重置邀请码'}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            把邀请码发给组员，他们在「加入工作空间」中输入即可加入。
          </p>
          {regenerate.error && (
            <p className="text-sm text-destructive">{(regenerate.error as ApiError).message}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            成员
            <Badge variant="secondary" className="ml-2">
              {members?.length ?? 0}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : error ? (
            <p className="py-8 text-center text-destructive">{(error as ApiError).message}</p>
          ) : (
            <div className="divide-y">
              {(members ?? []).map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm text-white ${generateAvatarColor(
                        member.nickname,
                      )}`}
                    >
                      {getInitials(member.nickname)}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-medium">
                        {member.nickname}
                        {member.userId === user?.id && (
                          <span className="text-xs text-muted-foreground">(你)</span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{member.username} · 加入于 {formatDate(member.joinedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant={member.role === 'admin' ? 'default' : 'secondary'}>
                      {member.role === 'admin' ? '管理员' : '成员'}
                    </Badge>

                    {isAdmin && member.userId !== user?.id && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        aria-label="移除成员"
                        onClick={() => handleRemove(member.id, member.nickname)}
                        disabled={removeMember.isPending}
                      >
                        <UserMinus className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              {(members ?? []).length === 0 && (
                <p className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
                  <Trash2 className="h-4 w-4" />
                  暂无成员
                </p>
              )}
            </div>
          )}

          {removeMember.error && (
            <p className="mt-2 text-sm text-destructive">{(removeMember.error as ApiError).message}</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
