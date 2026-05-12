# Assignment Board Complete Features Design

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete all core features for the Assignment Board Electron desktop app to enable local/docker deployment with full functionality: assignment management, member management, task assignment, file uploads, and real-time synchronization.

**Architecture:** Extend existing Electron + React + SQLite architecture with new pages, IPC handlers, and file upload system. Use IPC event broadcasting for cross-window synchronization.

**Tech Stack:** Electron 34, React 18, Vite, TypeScript, SQLite (better-sqlite3), Drizzle ORM, Tailwind CSS, shadcn/ui

---

## 1. Critical Bug Fixes (Must Fix First)

### 1.1 Database Schema Mismatch

**Problem:** `initializeTables()` in `electron/db/index.ts` is missing columns that exist in Drizzle schema:
- `assignments` table missing: `course_name`, `template_key`, `is_archived`
- `tasks` table missing: `due_at`

**Solution:** Update `initializeTables()` to include all columns from Drizzle schema.

**Files to modify:**
- `electron/db/index.ts` (lines 60-93)

### 1.2 Board Page Column Inconsistency

**Problem:** `board-page.tsx` has 3 columns (todo, in_progress, done) while `assignment-page.tsx` has 4 columns (todo, in_progress, review, done).

**Solution:** Add "review" column to `board-page.tsx`.

**Files to modify:**
- `src/pages/board-page.tsx` (lines 126-130)

### 1.3 Cross-Boundary Import

**Problem:** `board-page.tsx` imports `TaskStatus` from `electron/db/schema` (line 17), violating IPC-only architecture.

**Solution:** Define `TaskStatus` locally in renderer or in `src/types/api.ts`.

**Files to modify:**
- `src/pages/board-page.tsx` (line 17)
- `src/types/api.ts` (add TaskStatus definition)

---

## 2. Assignment Detail Page (Complete Assignment Management)

### 2.1 New Assignment Detail Page

**Route:** `/assignment/:assignmentId/edit` or modal overlay

**Features:**
- Edit title, description, courseName, deadline, templateKey
- Archive/unarchive assignment
- Delete assignment with confirmation
- View assignment statistics (task count, completion rate)

**Files to create:**
- `src/pages/assignment-detail-page.tsx`

**Files to modify:**
- `src/App.tsx` (add route)
- `src/pages/workspace-page.tsx` (add edit button)
- `src/pages/assignment-page.tsx` (add edit button)

### 2.2 Update Assignment Dialog Enhancement

**Enhance existing create dialog to support editing:**
- Pre-fill all fields when editing
- Add description field to create dialog
- Support both create and edit modes

**Files to modify:**
- `src/pages/workspace-page.tsx` (lines 282-342)

---

## 3. Member Management Page

### 3.1 New Members Page

**Route:** `/members`

**Features:**
- List all members with nickname, avatar, join date
- Edit member nickname
- Upload/change avatar (local file)
- View member's assigned tasks
- Search/filter members

**Files to create:**
- `src/pages/members-page.tsx`

**Files to modify:**
- `src/App.tsx` (add route)
- `src/pages/home-page.tsx` (add navigation link)

### 3.2 Avatar Upload System

**Features:**
- Select image file via dialog
- Copy to app storage directory
- Store relative path in database
- Display avatar in member list and task cards

**Files to create:**
- `electron/ipc/avatar.ts` (new IPC handlers)

**Files to modify:**
- `electron/preload.ts` (expose avatar methods)
- `src/hooks/use-member.ts` (add avatar methods)
- `src/types/electron.d.ts` (add avatar types)

---

## 4. Task Assignment & Editing

### 4.1 Task Detail Dialog

**Features:**
- Click task card to open detail dialog
- Edit title, description, status, assignee, due date
- View/add/remove resources (URLs and files)
- View/add/remove comments
- Delete task with confirmation

**Files to create:**
- `src/components/task-detail-dialog.tsx`

**Files to modify:**
- `src/pages/assignment-page.tsx` (add click handler)
- `src/pages/board-page.tsx` (add click handler)

### 4.2 Task Reassignment

**Features:**
- Change assignee on existing tasks
- Show current assignee with option to change
- Update task card display after reassignment

**Implementation:** Part of Task Detail Dialog (4.1)

---

## 5. File Upload System (URL + Local Files)

### 5.1 Resource Management UI

**Features:**
- Add URL link (paste URL, auto-detect type)
- Add local file (file dialog, copy to storage)
- Display resource list with type icons
- Preview images inline
- Delete resources
- Drag-and-drop file upload

**Files to create:**
- `src/components/resource-manager.tsx`
- `src/components/file-upload.tsx`

**Files to modify:**
- `src/components/task-detail-dialog.tsx` (integrate resource manager)
- `src/hooks/use-tasks.ts` (wire up addResource/removeResource)

### 5.2 File Storage System

**Features:**
- Store files in `app.getPath('userData')/uploads/` directory
- Generate unique filenames to avoid conflicts
- Store relative paths in database
- Support common file types (PDF, images, documents)
- File size validation (max 50MB)

**Files to create:**
- `electron/ipc/files.ts` (new IPC handlers)

**Files to modify:**
- `electron/preload.ts` (expose file methods)
- `electron/db/schema.ts` (update resources table for file paths)
- `src/types/api.ts` (update Resource interface)
- `src/types/electron.d.ts` (add file types)

### 5.3 Database Schema Update for Files

**Current `resources` table:**
```sql
resources (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  type TEXT DEFAULT 'link',
  created_at INTEGER NOT NULL
)
```

**Updated `resources` table:**
```sql
resources (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  name TEXT NOT NULL,
  url TEXT,                    -- For URL links
  file_path TEXT,              -- For local files (relative path)
  file_size INTEGER,           -- File size in bytes
  mime_type TEXT,              -- MIME type for files
  type TEXT DEFAULT 'link',    -- 'link' or 'file'
  created_at INTEGER NOT NULL
)
```

**Files to modify:**
- `electron/db/schema.ts` (update resources table)
- `electron/db/index.ts` (update initializeTables)
- Generate new migration: `npm run db:generate`

---

## 6. Cross-Window Synchronization

### 6.1 IPC Event Broadcasting

**Features:**
- Broadcast task changes to all windows
- Broadcast assignment changes to all windows
- Broadcast member changes to all windows
- Use `webContents.send()` for push notifications

**Implementation:**
- Add `broadcastToRenderers()` helper function
- Add event listeners in renderer hooks
- Use React Query invalidation for automatic UI updates

**Files to create:**
- `electron/ipc/events.ts` (event broadcasting system)

**Files to modify:**
- `electron/ipc/task.ts` (add broadcast calls)
- `electron/ipc/assignment.ts` (add broadcast calls)
- `electron/ipc/member.ts` (add broadcast calls)
- `electron/preload.ts` (expose event listeners)
- `src/hooks/use-tasks.ts` (add event listeners)
- `src/hooks/use-assignments.ts` (add event listeners)
- `src/hooks/use-member.ts` (add event listeners)

### 6.2 React Query Integration

**Features:**
- Use React Query for data fetching and caching
- Automatic cache invalidation on events
- Optimistic updates for better UX
- Background refetching

**Files to create:**
- `src/lib/query-client.ts` (React Query configuration)
- `src/hooks/use-database-sync.ts` (event listener hook)

**Files to modify:**
- `src/App.tsx` (wrap with QueryClientProvider)
- All hooks (convert to React Query)

---

## 7. Implementation Order

### Phase 1: Foundation (Critical)
1. Fix database schema mismatch (1.1)
2. Fix board page columns (1.2)
3. Fix cross-boundary import (1.3)
4. Add React Query setup (6.2)

### Phase 2: Core Features
5. Assignment detail page (2.1, 2.2)
6. Member management page (3.1)
7. Task detail dialog (4.1, 4.2)

### Phase 3: File System
8. File storage system (5.2)
9. Resource management UI (5.1)
10. Database schema update (5.3)

### Phase 4: Synchronization
11. IPC event broadcasting (6.1)
12. Integrate with all hooks (6.1)

---

## 8. Success Criteria

### Functional Requirements
- [ ] Create/edit assignments with all fields (title, description, courseName, deadline)
- [ ] View/manage all members with avatars
- [ ] Create/edit tasks with assignment to members
- [ ] Upload files and add URL links to tasks
- [ ] Real-time sync across multiple windows

### Technical Requirements
- [ ] No database schema mismatches
- [ ] No cross-boundary imports
- [ ] All IPC handlers properly registered
- [ ] All types properly defined
- [ ] All hooks properly wired

### Quality Requirements
- [ ] No TypeScript errors
- [ ] No runtime errors
- [ ] Responsive UI
- [ ] Proper error handling
- [ ] Loading states for async operations

---

## 9. File Structure Summary

### New Files
```
src/
├── components/
│   ├── task-detail-dialog.tsx
│   ├── resource-manager.tsx
│   └── file-upload.tsx
├── pages/
│   ├── assignment-detail-page.tsx
│   └── members-page.tsx
├── hooks/
│   └── use-database-sync.ts
└── lib/
    └── query-client.ts

electron/
├── ipc/
│   ├── avatar.ts
│   ├── files.ts
│   └── events.ts
└── db/
    └── migrations/ (generated)
```

### Modified Files
```
src/
├── App.tsx
├── pages/
│   ├── workspace-page.tsx
│   ├── assignment-page.tsx
│   ├── board-page.tsx
│   └── home-page.tsx
├── hooks/
│   ├── use-tasks.ts
│   ├── use-assignments.ts
│   └── use-member.ts
└── types/
    ├── api.ts
    └── electron.d.ts

electron/
├── main.ts
├── preload.ts
├── db/
│   ├── schema.ts
│   └── index.ts
└── ipc/
    ├── task.ts
    ├── assignment.ts
    └── member.ts
```

---

## 10. Dependencies

### New Dependencies
- `@tanstack/react-query` - For data fetching and caching

### Existing Dependencies (already installed)
- `better-sqlite3` - SQLite database
- `drizzle-orm` - Database ORM
- `electron-store` - Persistent storage
- `uuid` - ID generation
- `lucide-react` - Icons
- `@radix-ui/*` - UI components

---

## 11. Risk Assessment

### High Risk
- **Database migration** - Schema changes may break existing data
  - Mitigation: Test migration on copy of database first
- **File upload security** - Potential path traversal attacks
  - Mitigation: Validate file paths, use relative paths only

### Medium Risk
- **Cross-window sync** - Race conditions with concurrent edits
  - Mitigation: Use optimistic updates with conflict resolution
- **React Query integration** - Major refactor of all hooks
  - Mitigation: Incremental migration, one hook at a time

### Low Risk
- **UI components** - Standard shadcn/ui components
  - Mitigation: Follow existing patterns

---

## 12. Testing Strategy

### Unit Tests
- Database schema validation
- IPC handler logic
- Utility functions

### Integration Tests
- End-to-end workflows
- Cross-window synchronization
- File upload/download

### Manual Testing
- All CRUD operations
- File upload with various types
- Multiple window scenarios
- Error handling edge cases

---

## 13. Documentation

### User Documentation
- How to create assignments
- How to manage members
- How to upload files
- How to use multiple windows

### Developer Documentation
- Architecture overview
- IPC communication patterns
- Database schema
- Adding new features

---

## 14. Future Enhancements (Out of Scope)

- Real-time collaboration (WebSocket)
- Cloud sync
- Mobile app
- Advanced permissions
- Template system
- Export/import functionality
- Notifications system
- Comments with mentions
- File versioning
- Bulk operations

---

## 15. References

### Official Documentation
- [Electron IPC](https://www.electronjs.org/docs/latest/api/ipc-main)
- [Electron Dialog](https://www.electronjs.org/docs/latest/api/dialog)
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [Drizzle ORM](https://orm.drizzle.team/)
- [React Query](https://tanstack.com/query/latest)
- [shadcn/ui](https://ui.shadcn.com/)

### Codebase References
- `electron/db/schema.ts` - Database schema
- `electron/ipc/` - IPC handlers
- `src/hooks/` - React hooks
- `src/pages/` - Page components
- `src/components/ui/` - UI components

---

## 16. Glossary

- **IPC** - Inter-Process Communication (Electron main ↔ renderer)
- **WAL** - Write-Ahead Logging (SQLite performance mode)
- **Drizzle** - TypeScript ORM for SQL databases
- **React Query** - Data fetching and caching library
- **shadcn/ui** - Component library built on Radix UI
- **Context Isolation** - Electron security feature
- **Preload Script** - Electron script with Node.js access

---

## 17. Revision History

| Date | Version | Changes |
|------|---------|---------|
| 2026-05-12 | 1.0 | Initial design document |

---

## 18. Approval

**Design Status:** PENDING

**Approved By:** _________________

**Date:** _________________

**Notes:** _________________
