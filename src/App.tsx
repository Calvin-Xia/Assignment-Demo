import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'
import { useDatabaseSync } from './hooks/use-database-sync'
import { HomePage } from './pages/home-page'
import { WorkspacePage } from './pages/workspace-page'
import { BoardPage } from './pages/board-page'
import { AssignmentPage } from './pages/assignment-page'
import { MembersPage } from './pages/members-page'

function AppContent() {
  useDatabaseSync()

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/workspace" element={<WorkspacePage />} />
        <Route path="/board" element={<BoardPage />} />
        <Route path="/assignment/:assignmentId" element={<AssignmentPage />} />
        <Route path="/members" element={<MembersPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  )
}

export default App
