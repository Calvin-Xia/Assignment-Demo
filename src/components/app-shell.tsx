import { Link, useLocation, useParams } from 'react-router-dom'
import { LayoutGrid, Users } from 'lucide-react'
import { useAuth } from '../contexts/auth-context'
import { useLogout } from '../hooks/use-auth'
import { useWorkspace } from '../hooks/use-workspaces'
import { Button } from './ui/button'
import { cn } from '@/lib/utils'

interface AppShellProps {
  children: React.ReactNode
}

/** 读取当前路由上的 workspaceId（若存在），用于面包屑与工作空间内导航 */
function useCurrentWorkspaceId(): string | undefined {
  const params = useParams<{ workspaceId?: string }>()
  return params.workspaceId
}

export function AppShell({ children }: AppShellProps) {
  const { user } = useAuth()
  const logout = useLogout()
  const location = useLocation()
  const workspaceId = useCurrentWorkspaceId()

  // 仅在工作空间路由下请求详情，避免 dashboard 上多一次无谓请求
  const { data: workspace } = useWorkspace(workspaceId)

  const navItems = workspaceId
    ? [
        { to: `/workspace/${workspaceId}`, label: '作业', icon: LayoutGrid, match: 'exact' },
        { to: `/workspace/${workspaceId}/members`, label: '成员', icon: Users, match: 'exact' },
      ]
    : []

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 items-center gap-6">
            <Link to="/" className="shrink-0 text-lg font-bold">
              作业看板
            </Link>

            {workspace && (
              <div className="flex min-w-0 items-center gap-1 text-sm">
                <span className="text-muted-foreground">/</span>
                <span className="truncate font-medium">{workspace.name}</span>
              </div>
            )}

            {navItems.length > 0 && (
              <nav className="flex items-center gap-1">
                {navItems.map((item) => {
                  const isActive =
                    location.pathname === item.to ||
                    location.pathname.startsWith(`${item.to}/`)
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors',
                        isActive
                          ? 'bg-accent font-medium text-accent-foreground'
                          : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  )
                })}
              </nav>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {user?.nickname || user?.username}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
            >
              {logout.isPending ? '登出中...' : '登出'}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </div>
  )
}
