# AGENTS.md - Assignment Board

## Project Overview

Electron desktop app for university group assignment collaboration with Kanban board.
Tech: Electron + React 18 + Vite + TypeScript + SQLite (better-sqlite3) + Drizzle ORM + Tailwind + shadcn/ui

## Architecture

```
├── electron/           # Main process (Node.js, CommonJS)
│   ├── main.ts         # Entry point, window creation, IPC registration
│   ├── preload.ts      # contextBridge - exposes window.api to renderer
│   ├── db/             # Database layer
│   │   ├── index.ts    # Connection management, manual table init
│   │   ├── schema.ts   # Drizzle schema definitions
│   │   └── migrations/ # Drizzle-generated migrations
│   └── ipc/            # IPC handlers (workspace, member, assignment, task)
├── src/                # Renderer process (React, ESM)
│   ├── pages/          # Route components (home, workspace, board, assignment)
│   ├── hooks/          # Custom hooks wrapping window.api calls
│   ├── components/ui/  # shadcn/ui components
│   ├── types/          # TypeScript types for renderer
│   │   ├── api.ts      # Data interfaces (Member, Assignment, Task, etc.)
│   │   └── electron.d.ts # window.api type declarations
│   └── lib/utils.ts    # Utility functions
```

## Critical Commands

```bash
npm run dev            # Start dev (builds electron first, then vite + electron)
npm run build          # Build both vite and electron
npm run build:electron # Build electron only (tsc + vite preload)
npm run build:vite     # Build renderer only (tsc + vite)
npm run db:generate    # Generate Drizzle migration from schema changes
npm run db:migrate     # Run pending migrations
npm run dist:win       # Build Windows installer (NSIS)
```

## Two TypeScript Configs

- `tsconfig.json` - Renderer: ESM, bundler resolution, `@/*` → `src/*`
- `electron/tsconfig.json` - Main process: CommonJS, node resolution, output to `dist-electron/`

Path aliases: `@/*` maps to `src/*`, `@electron/*` maps to `electron/*`

## IPC Communication Pattern

1. Preload (`electron/preload.ts`) exposes `window.api` via `contextBridge`
2. Main process handlers in `electron/ipc/*.ts` register with `ipcMain.handle()`
3. Renderer calls `window.api.methodName()` which invokes `ipcRenderer.invoke()`
4. **Never import electron/ code directly in src/** - use IPC only

## Database

- SQLite database stored as `.db` files (user chooses location via dialog)
- Connection managed in `electron/db/index.ts` with WAL mode enabled
- **Tables initialized manually** in `initializeTables()` AND via Drizzle migrations
- Schema changes require both: update `electron/db/schema.ts` then run `db:generate`

### Timestamp Convention

All timestamps are **Unix seconds** (not milliseconds). Use `Math.floor(Date.now() / 1000)` for new timestamps. See `formatDate()` in `src/lib/utils.ts` for conversion.

## Data Model

- **Members** - identified by deviceId (UUID from electron-store), have nickname
- **Assignments** - group of tasks, has title/description/deadline/courseName
- **Tasks** - belong to assignment, status: todo/in_progress/review/done, has order (REAL for drag sorting)
- **Resources** - links attached to tasks
- **Comments** - on tasks, by members

## Custom Hooks (src/hooks/)

- `useWorkspace()` - create/open/close .db files, recent list in localStorage
- `useMember()` - device identity via electron-store, nickname management
- `useAssignments()` - CRUD for assignments
- `useTasks()` - CRUD for tasks, resources, comments

## UI Components

Using shadcn/ui (Radix primitives + Tailwind). Components in `src/components/ui/`:
- Button, Card, Dialog, Input, Textarea, Select, Badge, DropdownMenu

## Known Quirks

1. **board-page.tsx imports TaskStatus from electron/db/schema** - this is a cross-boundary import that works due to bundling but should be avoided for new code
2. **Recent workspaces** stored in renderer's localStorage (key: `recent-workspaces`), not in electron-store
3. **deviceId** persisted in electron-store, survives app restarts
4. **No tests** - no test framework configured
5. **No linter** - only prettier for formatting (semi: false, singleQuote: true)

## Formatting

- Prettier: no semicolons, single quotes, 100 char width, trailing commas (es5)
- EditorConfig: LF line endings, 2-space indent
- Tailwind: use `cn()` utility from `src/lib/utils.ts` for conditional classes

## Adding New Features

1. Define types in `src/types/api.ts` (for renderer) and optionally in `electron/db/schema.ts` (for DB)
2. Add IPC handler in `electron/ipc/` and register in `electron/main.ts`
3. Expose method in `electron/preload.ts` and add to `ElectronAPI` type
4. Create/update hook in `src/hooks/` to wrap the API call
5. Use hook in page components

## Common Pitfalls

- Don't import from `electron/` in `src/` files - use IPC
- Don't use milliseconds for timestamps - use Unix seconds
- Remember to register new IPC handlers in `electron/main.ts`
- Keep preload.ts ElectronAPI type in sync with actual implementations
