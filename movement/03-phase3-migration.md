# Phase 3: 功能迁移

## 目标

将现有 Electron 应用的作业、任务、看板功能迁移到 Web 版本。

---

## 3.1 数据库 Schema 调整

### 3.1.1 作业表（修改）

原表需要关联到工作空间：

```sql
CREATE TABLE assignments (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  title TEXT NOT NULL,
  description TEXT,
  course_name TEXT,
  deadline INTEGER,
  template_key TEXT,
  is_archived INTEGER DEFAULT 0,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch())
);
```

**变更点：**
- 新增 `workspace_id` 字段
- `created_by` 改为引用 `users.id`

### 3.1.2 任务表（修改）

```sql
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo',
  assignee_id TEXT REFERENCES users(id),
  due_at INTEGER,
  order REAL NOT NULL DEFAULT 0,
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch())
);
```

**变更点：**
- `assignee_id` 改为引用 `users.id`

### 3.1.3 资源表

```sql
CREATE TABLE resources (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT,
  file_path TEXT,
  file_size INTEGER,
  mime_type TEXT,
  type TEXT DEFAULT 'link',
  created_at INTEGER DEFAULT (unixepoch())
);
```

### 3.1.4 评论表（修改）

```sql
CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  content TEXT NOT NULL,
  created_at INTEGER DEFAULT (unixepoch())
);
```

**变更点：**
- `member_id` 改为 `user_id`

---

## 3.2 作业 API

### 3.2.1 GET `/api/workspaces/:wid/assignments`

- [ ] 需要认证 + 工作空间成员验证
- [ ] 查询该工作空间的所有作业
- [ ] 支持按状态筛选（进行中/已归档）

### 3.2.2 POST `/api/workspaces/:wid/assignments`

- [ ] 需要认证 + 成员验证
- [ ] 接收参数：`title`, `description`, `courseName`, `deadline`
- [ ] `created_by` 设为当前用户

### 3.2.3 PUT `/api/assignments/:id`

- [ ] 需要认证 + 验证用户属于该作业所属工作空间
- [ ] 可更新字段：`title`, `description`, `deadline`, `isArchived`

### 3.2.4 DELETE `/api/assignments/:id`

- [ ] 需要认证 + 验证权限
- [ ] 级联删除相关任务、资源、评论

---

## 3.3 任务 API

### 3.3.1 GET `/api/assignments/:aid/tasks`

- [ ] 返回任务列表，包含负责人信息
- [ ] 按 `order` 排序

### 3.3.2 POST `/api/assignments/:aid/tasks`

- [ ] 创建新任务
- [ ] 默认状态 `todo`，默认 `order` 为最大值 + 1

### 3.3.3 PUT `/api/tasks/:id`

- [ ] 可更新：`title`, `description`, `status`, `assigneeId`, `dueAt`
- [ ] 状态变更：`todo` → `in_progress` → `review` → `done`

### 3.3.4 PUT `/api/tasks/:id/reorder`

- [ ] 接收参数：`newOrder`（REAL 值）
- [ ] 支持拖拽排序逻辑

### 3.3.5 DELETE `/api/tasks/:id`

- [ ] 级联删除资源和评论

---

## 3.4 评论 API

### 3.4.1 GET `/api/tasks/:tid/comments`

- [ ] 返回评论列表，包含用户昵称
- [ ] 按创建时间排序

### 3.4.2 POST `/api/tasks/:tid/comments`

- [ ] 添加评论
- [ ] `user_id` 设为当前用户

---

## 3.5 文件上传（R2）

### 3.5.1 POST `/api/tasks/:tid/resources`

- [ ] 接收文件上传
- [ ] 上传到 R2 bucket
- [ ] 记录元数据到 resources 表
- [ ] 返回文件访问 URL

### 3.5.2 DELETE `/api/resources/:id`

- [ ] 删除 R2 文件
- [ ] 删除 resources 记录

### 3.5.3 GET `/api/resources/:id/download`

- [ ] 从 R2 获取文件
- [ ] 返回文件流

---

## 3.6 前端迁移

### 3.6.1 项目结构调整

```
src/
├── components/
│   ├── ui/              # shadcn/ui 组件（保留）
│   ├── Board.tsx        # 看板组件（迁移）
│   ├── TaskCard.tsx     # 任务卡片（迁移）
│   └── ...
├── hooks/
│   ├── useAuth.ts       # 新增：认证 hook
│   ├── useWorkspace.ts  # 修改：调用 API
│   ├── useAssignments.ts # 修改：调用 API
│   ├── useTasks.ts      # 修改：调用 API
│   └── ...
├── pages/
│   ├── LoginPage.tsx    # 新增
│   ├── RegisterPage.tsx # 新增
│   ├── DashboardPage.tsx # 新增
│   ├── WorkspacePage.tsx # 修改
│   └── BoardPage.tsx    # 修改
├── lib/
│   ├── api.ts           # 新增：API 客户端
│   └── utils.ts         # 保留
└── types/
    ├── api.ts           # 修改：更新类型
    └── index.ts         # 新增
```

### 3.6.2 API 客户端

- [ ] 创建 `src/lib/api.ts`
- [ ] 封装 fetch，自动添加 Authorization header
- [ ] 统一错误处理（401 跳转登录）

```typescript
const api = {
  auth: {
    register: (data) => post('/api/auth/register', data),
    login: (data) => post('/api/auth/login', data),
    logout: () => post('/api/auth/logout'),
    me: () => get('/api/auth/me'),
  },
  workspaces: {
    list: () => get('/api/workspaces'),
    create: (data) => post('/api/workspaces', data),
    join: (code) => post('/api/workspaces/join', { invite_code: code }),
    get: (id) => get(`/api/workspaces/${id}`),
    members: (id) => get(`/api/workspaces/${id}/members`),
  },
  assignments: {
    list: (wid) => get(`/api/workspaces/${wid}/assignments`),
    create: (wid, data) => post(`/api/workspaces/${wid}/assignments`, data),
    update: (id, data) => put(`/api/assignments/${id}`, data),
    delete: (id) => del(`/api/assignments/${id}`),
  },
  // ...
}
```

### 3.6.3 Hook 改造

- [ ] `useWorkspace` → 调用 `api.workspaces.*`
- [ ] `useAssignments` → 调用 `api.assignments.*`
- [ ] `useTasks` → 调用 `api.tasks.*`
- [ ] 移除所有 `window.api` 调用

### 3.6.4 看板页面迁移

- [ ] 复用现有 Board 组件逻辑
- [ ] 拖拽排序改用乐观更新 + API 调用
- [ ] 实时更新改用 React Query 的 `invalidateQueries`

---

## 3.7 测试

- [ ] 创建作业
- [ ] 创建任务并拖拽排序
- [ ] 任务状态流转
- [ ] 分配负责人
- [ ] 文件上传下载
- [ ] 评论功能
