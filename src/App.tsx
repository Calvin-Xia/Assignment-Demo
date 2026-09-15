import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'
import { AuthProvider } from '@/contexts/auth-context'
import { ProtectedRoute } from '@/components/protected-route'
import { AppShell } from '@/components/app-shell'
import { LoginPage } from '@/pages/login-page'
import { RegisterPage } from '@/pages/register-page'

// 业务页面按路由懒加载：登录/注册留在首包（未登录用户的第一个页面），
// 其余页面在登录后才按需拉取。
const HomePage = lazy(() =>
  import('@/pages/home-page').then((m) => ({ default: m.HomePage })),
)
const WorkspacePage = lazy(() =>
  import('@/pages/workspace-page').then((m) => ({ default: m.WorkspacePage })),
)
const BoardPage = lazy(() =>
  import('@/pages/board-page').then((m) => ({ default: m.BoardPage })),
)
const AssignmentPage = lazy(() =>
  import('@/pages/assignment-page').then((m) => ({ default: m.AssignmentPage })),
)
const MembersPage = lazy(() =>
  import('@/pages/members-page').then((m) => ({ default: m.MembersPage })),
)

function RouteFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="mt-2 text-sm text-muted-foreground">加载中...</p>
      </div>
    </div>
  )
}

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={<RouteFallback />}>{children}</Suspense>
      </AppShell>
    </ProtectedRoute>
  )
}

function AppContent() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/"
          element={
            <ProtectedLayout>
              <HomePage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/workspace/:workspaceId"
          element={
            <ProtectedLayout>
              <WorkspacePage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/workspace/:workspaceId/board/:assignmentId"
          element={
            <ProtectedLayout>
              <BoardPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/workspace/:workspaceId/assignment/:assignmentId"
          element={
            <ProtectedLayout>
              <AssignmentPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/workspace/:workspaceId/members"
          element={
            <ProtectedLayout>
              <MembersPage />
            </ProtectedLayout>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </QueryClientProvider>
  )
}

export default App
