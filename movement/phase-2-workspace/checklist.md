# Phase 2: 工作空间 - 验证清单

**状态：✅ 完成**
验证方式：`npm run test:worker`（`worker/test/workspaces.test.ts`，28 项）+ `npm run test:e2e` 第 2、7、9 节。

---

## T2.1 数据库 Schema

### 2.1.1 workspaces 表
- [x] 定义在 `worker/src/db/schema.ts`
- [x] 字段完整：`id` / `name` / `invite_code` / `created_by` / `created_at`
- [x] `invite_code` 有 UNIQUE 约束（`workspaces_invite_code_unique`）
- [x] `created_by` 外键引用 `users.id`，删除级联
- [x] `created_at` 默认 `(unixepoch())`

### 2.1.2 workspace_members 表
- [x] 字段完整：`id` / `workspace_id` / `user_id` / `role` / `joined_at`
- [x] `UNIQUE(workspace_id, user_id)` 约束存在（`workspace_members_workspace_user_unique`）
- [x] 外键正确引用 `workspaces.id` 与 `users.id`
- [x] `role` 默认 `'member'`
- [x] 额外增加 `workspace_members_user_id_idx` 索引（按用户查其工作空间）

### 2.1.3 迁移文件
- [x] 迁移已生成（与 Phase 1 合并为单条 `0000_good_scalphunter.sql`，因尚无线上库，避免迁移漂移）
- [x] SQL 语法正确，含 CREATE TABLE、索引与约束
- [x] 本地执行成功

---

## T2.2 邀请码生成工具

### 2.2.1 函数实现
- [x] `generateInviteCode()` 存在（`worker/src/lib/invite.ts`）
- [x] 返回 6 位字符串
- [x] 字符集为 `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`（排除 I/O/0/1 等易混字符）
- [x] 使用 `crypto.getRandomValues` 而非 `Math.random`
- [x] 200 次调用几乎全不相同（有测试）

### 2.2.2 唯一性保证
- [x] `generateUniqueInviteCode()` 查库冲突检查
- [x] 重复时重新生成，最多 10 次，超限抛错（防死循环）

### 2.2.3 格式校验
- [x] `isValidInviteCodeFormat()`：长度、字符集校验（有测试）

---

## T2.3 创建工作空间接口

### 2.3.1 路由配置
- [x] `POST /api/workspaces`，需要认证（未登录 → 401）

### 2.3.2 参数校验
- [x] 缺少 name → 400
- [x] name 为空/纯空格 → 400
- [x] name > 50 字符 → 400

### 2.3.3 业务逻辑
- [x] 创建成功返回 201
- [x] workspaces 表新增记录
- [x] workspace_members 表中创建者记录存在，`role = 'admin'`
- [x] `invite_code` 唯一

### 2.3.4 响应格式
- [x] 包含 `id` / `name` / `inviteCode` / `role`，另含 `createdBy` / `createdAt` / `memberCount`

---

## T2.4 加入工作空间接口

### 2.4.1 路由配置
- [x] `POST /api/workspaces/join`，需要认证

### 2.4.2 参数校验
- [x] 缺少 inviteCode → 400
- [x] 格式错误（长度不对、含 I/O/0/1）→ 400
- [x] 小写邀请码自动转大写后接受
- [x] 兼容 snake_case 的 `invite_code` 字段

### 2.4.3 业务逻辑
- [x] 正常加入返回 200
- [x] workspace_members 新增记录，`role = 'member'`
- [x] 无效邀请码 → 404
- [x] 已是成员 → 409

### 2.4.4 响应格式
- [x] 返回工作空间信息 + `role` + `memberCount`

---

## T2.5 获取工作空间列表接口

### 2.5.1 路由配置
- [x] `GET /api/workspaces`，需要认证

### 2.5.2 查询逻辑
- [x] 只返回当前用户加入的工作空间（有跨用户隔离测试）
- [x] 包含 `memberCount` 与调用者 `role`
- [x] 按 `createdAt` 排序
- [x] 无工作空间时返回空数组

### 2.5.3 响应格式
- [x] 返回 `{ workspaces: [...] }`，含 `id` / `name` / `inviteCode` / `role` / `memberCount` / `joinedAt`

---

## T2.6 工作空间详情接口

### 2.6.1 路由配置
- [x] `GET /api/workspaces/:id`，需要认证 + 成员校验

### 2.6.2 权限检查
- [x] 非成员 → 403
- [x] 不存在 → 404

### 2.6.3 响应格式
- [x] 返回详情，含当前用户 `role` 与 `memberCount`

---

## T2.7 成员列表接口

### 2.7.1 路由配置
- [x] `GET /api/workspaces/:id/members`，需要认证 + 成员校验

### 2.7.2 查询逻辑
- [x] 返回全部成员，含 `nickname` / `username`
- [x] 排序：管理员优先 → `joined_at` → `id` 作为确定性兜底
      （`joined_at` 精度为秒，同秒加入的成员顺序必须稳定，有测试断言重复读取结果一致）
- [x] 非成员 → 403

### 2.7.3 响应格式
- [x] 返回 `{ members: [{ id, userId, username, nickname, role, joinedAt }] }`

---

## T2.8 工作空间权限中间件

### 2.8.1 函数实现
- [x] 未采用「中间件」形式，而是 `worker/src/lib/access.ts` 中的显式辅助函数
      （`getWorkspaceRole` / `workspaceExists` / `getAssignmentAccess` / `getTaskAccess`），
      在 handler 中调用。原因是 `getWorkspaceRole` 需要在多种嵌套路径下复用，
      且 handler 需要区分 404 与 403，集中到一个函数里更易审计。

### 2.8.2 权限检查
- [x] 解析目标资源所属的 workspace
- [x] 查询 `workspace_members`
- [x] 非成员 → 403；资源不存在 → 404

### 2.8.3 上下文注入
- [x] 返回 `role` 供 handler 判断管理员权限

---

## T2.9 前端 API 客户端扩展

### 2.9.1 API 方法
- [x] `api.workspaces.list()` / `create(name)` / `join(code)` / `get(id)` / `members(id)`
- [x] 额外：`regenerateInvite(id)` / `removeMember(wid, mid)` / `remove(id)`

### 2.9.2 类型定义
- [x] `Workspace` / `WorkspaceMember` 接口存在且与响应匹配（`src/types/api.ts`）

### 2.9.3 Hooks
- [x] `use-workspaces.ts` 提供 list / detail / members / 各 mutation，并统一失效相关缓存

---

## T2.10 Dashboard 页面（工作空间列表）

### 2.10.1 页面访问
- [x] `/` 路由可访问，需要登录（`ProtectedLayout`）

### 2.10.2 页面元素
- [x] 页面标题、当前用户信息（顶部）、登出按钮
- [x] 「创建工作空间」与「加入工作空间」按钮

### 2.10.3 数据加载
- [x] 列表正确加载，loading 态显示 spinner
- [x] 空状态提示「还没有工作空间」并给出两种入口按钮

### 2.10.4 交互
- [x] 点击卡片进入工作空间
- [x] 卡片显示名称、角色徽章、成员数、创建时间、邀请码

---

## T2.11 创建工作空间弹窗

### 2.11.1 弹窗触发
- [x] 点击「创建工作空间」打开

### 2.11.2 表单元素
- [x] 名称输入框、创建 / 取消按钮、关闭按钮

### 2.11.3 表单功能
- [x] 输入名称 → 调用 API
- [x] 成功后**在弹窗内显示邀请码**（而非直接跳走），并提供复制按钮
- [x] 邀请码可一键复制到剪贴板（`CopyButton`，失败时静默降级）
- [x] 另提供「进入工作空间」按钮

### 2.11.4 错误处理
- [x] 创建失败显示服务端错误信息
- [x] 名称为空时按钮禁用，输入框限制 50 字符

---

## T2.12 加入工作空间弹窗

### 2.12.1 弹窗触发
- [x] 点击「加入工作空间」打开

### 2.12.2 表单元素
- [x] 邀请码输入框、加入 / 取消按钮

### 2.12.3 表单功能
- [x] 输入自动转大写，限制 6 位，等宽字体放大显示
- [x] 不足 6 位时按钮禁用
- [x] 成功后跳转到该工作空间

### 2.12.4 错误处理
- [x] 无效邀请码显示「邀请码无效」
- [x] 已是成员显示「你已经是该工作空间的成员」

---

## T2.13 工作空间卡片

### 2.13.1 组件渲染
- [x] 显示名称、角色徽章、成员数、创建时间、邀请码
- [x] admin 与 member 徽章颜色区分（`default` vs `secondary`）

### 2.13.2 交互
- [x] 整卡可点击进入，hover 有背景反馈

---

## T2.14 成员管理页面

- [x] `/workspace/:workspaceId/members` 可访问（需要成员身份）
- [x] 显示邀请码 + 复制按钮
- [x] 管理员可重置邀请码（重置后旧码立即失效，有 API 测试）
- [x] 成员列表显示昵称、用户名、角色、加入时间、头像色块
- [x] 管理员可移除其他成员；不能移除自己（有测试）
- [x] 非管理员看不到管理入口（有测试）

---

## T2.15 集成测试

- [x] 2.15.1 创建工作空间并验证邀请码生成 — API + E2E
- [x] 2.15.2 用户 B 用邀请码加入 — E2E 第 7 节
- [x] 2.15.3 多用户协作：成员数增加、B 的列表出现该工作空间 — E2E
- [x] 2.15.4 错误场景：无效邀请码 404、重复加入 409、非成员访问 403 — API 测试

---

## 完成标准

- [x] 所有 API 接口测试通过（28 项）
- [x] 前端页面功能正常
- [x] 工作空间流程完整（创建 → 邀请 → 加入 → 成员管理 → 删除）
- [x] 权限控制有效（非成员 403、非管理员 403）
- [x] 多用户场景正常
- [x] 无 TypeScript 错误
