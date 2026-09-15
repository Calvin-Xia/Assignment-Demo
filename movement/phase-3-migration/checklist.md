# Phase 3: 功能迁移 - 验证清单

**状态：✅ 完成**
验证方式：`npm run test:worker`（`assignments` 26 + `tasks` 32 + `comments` 13 + `resources` 19，共 90 项）+ `npm run test:e2e` 第 3-8、13 节。

---

## T3.1 Schema 迁移

### 3.1.1 assignments 表
- [x] `workspace_id` 字段存在，外键引用 `workspaces.id`
- [x] `created_by` 引用 `users.id`
- [x] 额外 `is_archived` / `updated_at` / `assignments_workspace_id_idx` 索引
- [x] 迁移文件已生成

### 3.1.2 tasks 表
- [x] `assignee_id` 引用 `users.id`（`ON DELETE SET NULL`）
- [x] `created_by` 同样引用 `users.id`
- [x] 物理列名 `sort_order`（`order` 是 SQL 关键字），应用层字段名仍为 `order`
- [x] `tasks_assignment_id_idx` / `tasks_assignee_id_idx` 索引

### 3.1.3 resources 表
- [x] 字段完整：`name` / `type` / `url` / `file_key` / `file_size` / `mime_type` / `created_by`
- [x] 外键引用 `tasks.id`
- [x] `resources_task_id_idx` 索引

### 3.1.4 comments 表
- [x] 使用 `user_id`（不再是 `member_id`），外键引用 `users.id`
- [x] `comments_task_id_idx` 索引

> **注意**：路由层不依赖 `ON DELETE CASCADE` 生效（D1 不保证），
> 删除作业/任务时显式清理子记录与 R2 对象，并由测试验证级联结果。

---

## T3.2 作业 API

### 3.2.1 获取作业列表
- [x] `GET /api/workspaces/:wid/assignments`
- [x] 需要认证 + 成员校验；非成员 → 403；工作空间不存在 → 404
- [x] 支持 `?archived=0|1` 筛选，省略则返回全部
- [x] 按 `updated_at` 倒序
- [x] 每条返回 `taskCounts`（total / 各状态数量）
- [x] 不跨工作空间泄漏（有测试）

### 3.2.2 创建作业
- [x] `POST /api/workspaces/:wid/assignments`
- [x] title 必填校验（空/纯空格 → 400）
- [x] 创建成功 → 201，`created_by` 为当前用户
- [x] 接受 Unix 秒或 ISO 日期字符串作为 `deadline`
- [x] 可选字段缺省为 null

### 3.2.3 更新作业
- [x] `PUT /api/assignments/:id`，校验调用者属于该工作空间
- [x] 可更新 title / description / courseName / deadline / isArchived
- [x] 传 `null` 可清空可空字段（`pickField` 区分「未传」与「显式 null」）
- [x] `updated_at` 自动更新
- [x] 空 patch → 400
- [x] 普通成员也可更新（协作场景，有测试）

### 3.2.4 删除作业
- [x] `DELETE /api/assignments/:id`，校验权限
- [x] 级联删除任务、资源、评论（有测试逐项验证）
- [x] 删除后按 id 查询 → 404

---

## T3.3 任务 API

### 3.3.1 获取任务列表
- [x] `GET /api/assignments/:aid/tasks`
- [x] 返回任务数组，按 `order` 升序
- [x] 通过 LEFT JOIN 附带负责人信息（`assignee.nickname` / `username`）
- [x] 未分配时 `assignee` 为 null

### 3.3.2 创建任务
- [x] `POST /api/assignments/:aid/tasks`
- [x] title 必填
- [x] 默认 `status = 'todo'`
- [x] 默认 `order` 为**同列**最大值 + 1（按列独立计数，有测试）
- [x] 创建成功 → 201
- [x] 校验 status 合法性、assignee 用户存在性

### 3.3.3 更新任务
- [x] `PUT /api/tasks/:id`
- [x] 可更新 title / description / status / assigneeId / dueAt / order
- [x] 状态值校验（非法 → 400）
- [x] `assigneeId: null` 正确解除分配（曾因 `??` 把 null 折叠成 undefined 而失败，已修复并有测试）
- [x] `dueAt: null` 清空截止时间
- [x] 全状态流转 `todo → in_progress → review → done`（有测试）

### 3.3.4 任务排序
- [x] `PUT /api/tasks/:id/reorder`，接受 `newOrder`
- [x] 可同时传 `status` 实现跨列拖拽
- [x] 兼容 `order` 字段别名
- [x] 非数字 → 400
- [x] 中点插入算法有单元测试（空列 / 首 / 尾 / 中点 / 连续插入 20 次不碰撞）

### 3.3.5 删除任务
- [x] `DELETE /api/tasks/:id`
- [x] 级联删除资源与评论，并先删除对应的 R2 对象（有测试）

---

## T3.4 评论 API

### 3.4.1 获取评论列表
- [x] `GET /api/tasks/:tid/comments`
- [x] 返回评论数组，含作者昵称（`author` 对象）
- [x] 按 `created_at` 升序

### 3.4.2 添加评论
- [x] `POST /api/tasks/:tid/comments`
- [x] content 必填，空/纯空格 → 400，> 2000 字符 → 400
- [x] `user_id` 为当前用户
- [x] 创建成功 → 201

### 3.4.3 删除评论
- [x] `DELETE /api/comments/:id`：作者本人可删，管理员可管理他人评论，其他成员 → 403（均有测试）

---

## T3.5 文件上传 API（R2）

### 3.5.1 上传文件
- [x] `POST /api/tasks/:tid/resources` 接受 `multipart/form-data`
- [x] 文件写入 R2（binding `FILES`）
- [x] 元数据记录到 resources 表
- [x] 返回资源对象与 `downloadUrl`
- [x] **不返回内部 `fileKey`**（避免 R2 路径外泄，有断言）
- [x] 空文件 → 400；超过 25 MB → 400；缺少 file 字段 → 400

### 3.5.2 添加外链资源
- [x] 同一路由接受 JSON 请求体创建 `type = 'link'` 资源
- [x] 校验 URL 必须以 `http://` 或 `https://` 开头（拒绝 `javascript:` 等）

### 3.5.3 删除文件
- [x] `DELETE /api/resources/:id`，同时删除 R2 对象与数据库记录
- [x] 删除后再下载 → 404（有测试）

### 3.5.4 下载文件
- [x] `GET /api/resources/:id/download`，需要成员鉴权
- [x] 返回文件流，`Content-Type` 与 `Content-Length` 正确
- [x] `Content-Disposition` 使用 `filename*=UTF-8''`，中文文件名可正常下载（有测试）
- [x] 对 link 类型资源 → 400
- [x] 非成员 → 403
- [x] **字节级往返验证**：上传内容与下载内容完全一致（API 测试 + E2E 各覆盖一次）

---

## T3.6 前端 API 客户端

### 3.6.1 API 方法
- [x] `api.assignments.list/create/get/update/remove`
- [x] `api.tasks.list/create/update/reorder/remove`
- [x] `api.comments.list/create/remove`
- [x] `api.resources.list/createLink/upload/remove/download`

### 3.6.2 类型定义
- [x] `Assignment` / `Task` / `Comment` / `Resource` 与响应一一对应
- [x] 辅助函数 `isArchived()`（API 返回 0/1 而非 boolean）
- [x] `MAX_UPLOAD_BYTES` 常量与后端保持一致（25 MB）

---

## T3.7 Hook 改造

### 3.7.1 useAssignments
- [x] **不含任何 `window.api` 调用**（全仓库已无 `window.api` 引用）
- [x] 基于 React Query，`workspaceId` 为 query key 的一部分
- [x] create / update / delete 后精确失效相关缓存（含工作空间详情，用于刷新作业计数）

### 3.7.2 useTasks
- [x] 基于 React Query
- [x] `useReorderTask` 实现**乐观更新**：先改缓存 → 失败回滚到快照 → 结束后统一失效
- [x] `useMoveTask` 计算落点 order 并调用 reorder（中点算法已抽为纯函数并单测）

### 3.7.3 useResources / useComments
- [x] upload / delete / createLink / download 与 create / delete 均已实现
- [x] 统一使用 `queryKeys` 常量，避免手写 key 不一致

---

## T3.8 看板页面迁移

### 3.8.1 Board 组件
- [x] 渲染正常，数据来自 `useTasks`
- [x] 四列显示（todo / in_progress / review / done），每列带计数徽章

### 3.8.2 TaskCard
- [x] 显示标题、描述（2 行截断）、负责人（头像色块 + 昵称）、截止日期
- [x] 点击打开详情弹窗；拖拽时有半透明反馈

### 3.8.3 拖拽排序
- [x] 列内与跨列拖拽均可
- [x] 落点有插入位置指示线
- [x] 乐观更新 UI，请求失败回滚
- [x] 拖拽结束后抑制误触发的 click（避免拖完自动弹窗）

### 3.8.4 任务详情
- [x] 弹窗正常打开
- [x] 可编辑标题 / 描述 / 状态 / 负责人 / 截止日期
- [x] 保存后列表自动刷新（依赖 query 失效）

### 3.8.5 任务创建
- [x] 创建按钮存在，表单含标题 / 描述 / 负责人 / 截止日期
- [x] 创建成功后出现在「待办」列末尾

---

## T3.9 工作空间页面迁移

- [x] `/workspace/:workspaceId` 可访问，需要登录且为成员
- [x] 显示名称、角色、成员数（可点击进成员页）、邀请码（可复制）
- [x] 作业列表支持「进行中 / 已归档 / 全部」筛选
- [x] 卡片显示课程、截止日期、完成进度条（done/total 百分比）
- [x] 创建 / 编辑 / 归档 / 取消归档 / 删除作业

---

## T3.10 列表视图页面

- [x] `/workspace/:workspaceId/assignment/:assignmentId` 可访问
- [x] 按状态筛选，每个状态显示数量
- [x] 排序：先按状态列顺序，再按列内 `order`
- [x] 点击行打开任务详情；与看板视图可互相切换

---

## T3.11 评论功能（前端）

- [x] 任务详情中显示评论列表（作者头像 + 昵称 + 时间 + 内容）
- [x] 输入框 + 发送按钮；Enter 发送、Shift+Enter 换行
- [x] 空内容不能提交
- [x] 仅作者可删除自己的评论

---

## T3.12 文件上传功能（前端）

- [x] 「上传文件」按钮 + 隐藏 input，选择后立即上传
- [x] 前端预校验大小（> 25 MB 直接提示，不发请求）
- [x] 资源列表区分文件与链接图标
- [x] 文件显示大小（B / KB / MB 自适应）
- [x] 点击文件名下载（走带鉴权的 fetch + blob，避免暴露 token 于 URL）
- [x] 删除资源（hover 显示删除按钮）
- [x] 外链资源可添加并跳转新标签页打开

---

## T3.13 集成测试

- [x] 作业流程：创建 / 编辑 / 归档 / 取消归档 / 删除（含级联）— API + E2E
- [x] 任务流程：创建 / 分配 / 改状态 / 拖拽到另一列 / 删除 — API + E2E
- [x] 评论流程：添加后刷新仍存在 — API + E2E
- [x] 文件流程：上传 → 出现在列表 → 下载内容一致 → 删除 — API + E2E（字节级校验）
- [x] 多用户协作：B 改状态 / 加评论，A 刷新可见 — E2E 第 7、8 节

---

## 完成标准

- [x] 所有 API 接口测试通过（90 项）
- [x] 前端页面功能完整
- [x] 看板拖拽正常（含刷新后持久化）
- [x] 文件上传下载正常（含中文文件名与二进制往返）
- [x] 多用户协作正常
- [x] 无 TypeScript 错误
- [x] 无 `window.api` 残留引用
