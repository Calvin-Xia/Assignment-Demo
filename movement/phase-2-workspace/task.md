# Phase 2: 工作空间 - 任务清单

> **状态**：✅ 完成
> 这是当初的实现计划，保留作为设计与取舍的记录。**当前进度请以 [`phase-2-workspace/checklist.md`](./checklist.md) 为准**，
> 其中每一项都标注了验证方式。验证方式：`npm run test:worker`（28 项相关用例）+ `npm run test:e2e`。
> 实现与原计划的差异见 [`00-overview.md`](./00-overview.md) 的「与原计划的偏差」。

## 任务依赖关系图

```
T2.1 数据库 Schema (依赖 Phase 1)
  └── T2.2 工作空间 API
        ├── T2.3 创建工作空间
        ├── T2.4 加入工作空间
        ├── T2.5 获取工作空间列表
        ├── T2.6 工作空间详情
        └── T2.7 成员列表
  └── T2.8 权限中间件
        └── T2.9 前端页面
              ├── T2.10 Dashboard 页面
              ├── T2.11 创建工作空间弹窗
              ├── T2.12 加入工作空间弹窗
              └── T2.13 工作空间卡片组件
```

---

## T2.1 数据库 Schema

**依赖**: Phase 1 完成  
**预计时间**: 1 小时

- [ ] 2.1.1 定义 workspaces 表
  - [ ] id: TEXT PRIMARY KEY
  - [ ] name: TEXT NOT NULL
  - [ ] invite_code: TEXT NOT NULL UNIQUE
  - [ ] created_by: TEXT NOT NULL REFERENCES users(id)
  - [ ] created_at: INTEGER DEFAULT (unixepoch())
- [ ] 2.1.2 定义 workspace_members 表
  - [ ] id: TEXT PRIMARY KEY
  - [ ] workspace_id: TEXT NOT NULL REFERENCES workspaces(id)
  - [ ] user_id: TEXT NOT NULL REFERENCES users(id)
  - [ ] role: TEXT NOT NULL DEFAULT 'member'
  - [ ] joined_at: INTEGER DEFAULT (unixepoch())
  - [ ] UNIQUE(workspace_id, user_id) 约束
- [ ] 2.1.3 生成迁移
  - [ ] 运行 `drizzle-kit generate`
  - [ ] 检查 SQL 正确性

---

## T2.2 邀请码生成工具

**依赖**: T2.1  
**预计时间**: 0.5 小时

- [ ] 2.2.1 实现 `generateInviteCode()` 函数
  - [ ] 字符集：ABCDEFGHJKLMNPQRSTUVWXYZ23456789
  - [ ] 长度：6 位
  - [ ] 随机性检查
- [ ] 2.2.2 实现唯一性检查
  - [ ] 生成后查询数据库确认不重复
  - [ ] 重复则重新生成

---

## T2.3 创建工作空间接口

**依赖**: T2.2  
**预计时间**: 1.5 小时

- [ ] 2.3.1 创建 `POST /api/workspaces` 路由
- [ ] 2.3.2 需要认证（authMiddleware）
- [ ] 2.3.3 参数校验
  - [ ] name: 1-50 字符
- [ ] 2.3.4 生成唯一邀请码
- [ ] 2.3.5 创建 workspaces 记录
  - [ ] 生成 UUID
  - [ ] 设置 created_by 为当前用户
- [ ] 2.3.6 自动添加创建者为成员
  - [ ] 插入 workspace_members
  - [ ] role = 'admin'
- [ ] 2.3.7 返回响应
  - [ ] 工作空间信息
  - [ ] 邀请码

---

## T2.4 加入工作空间接口

**依赖**: T2.1  
**预计时间**: 1 小时

- [ ] 2.4.1 创建 `POST /api/workspaces/join` 路由
- [ ] 2.4.2 需要认证
- [ ] 2.4.3 参数
  - [ ] invite_code: 6 位字符串
- [ ] 2.4.4 查找工作空间
  - [ ] 按 invite_code 查询
  - [ ] 不存在返回 404
- [ ] 2.4.5 检查是否已是成员
  - [ ] 查询 workspace_members
  - [ ] 已是成员返回 409
- [ ] 2.4.6 添加成员记录
  - [ ] 插入 workspace_members
  - [ ] role = 'member'
- [ ] 2.4.7 返回工作空间信息

---

## T2.5 获取工作空间列表接口

**依赖**: T2.1  
**预计时间**: 1 小时

- [ ] 2.5.1 创建 `GET /api/workspaces` 路由
- [ ] 2.5.2 需要认证
- [ ] 2.5.3 查询逻辑
  - [ ] 联表查询 workspace_members 和 workspaces
  - [ ] 筛选当前用户的记录
  - [ ] 包含成员数量统计
- [ ] 2.5.4 返回格式
  - [ ] 工作空间数组
  - [ ] 每个包含：id, name, role, memberCount, joinedAt

---

## T2.6 工作空间详情接口

**依赖**: T2.8  
**预计时间**: 1 小时

- [ ] 2.6.1 创建 `GET /api/workspaces/:id` 路由
- [ ] 2.6.2 需要认证 + 工作空间成员验证
- [ ] 2.6.3 返回详情
  - [ ] 工作空间基本信息
  - [ ] 当前用户角色
  - [ ] 成员列表（可选参数 ?includeMembers=true）

---

## T2.7 成员列表接口

**依赖**: T2.8  
**预计时间**: 0.5 小时

- [ ] 2.7.1 创建 `GET /api/workspaces/:id/members` 路由
- [ ] 2.7.2 需要认证 + 成员验证
- [ ] 2.7.3 查询成员列表
  - [ ] 联表查询 workspace_members 和 users
  - [ ] 按 joined_at 排序
- [ ] 2.7.4 返回格式
  - [ ] 成员数组
  - [ ] 每个包含：id, userId, nickname, role, joinedAt

---

## T2.8 工作空间权限中间件

**依赖**: T2.1  
**预计时间**: 1 小时

- [ ] 2.8.1 创建 `workspaceAuthMiddleware` 函数
- [ ] 2.8.2 提取 workspace_id
  - [ ] 从路由参数获取
  - [ ] 不存在返回 400
- [ ] 2.8.3 验证成员身份
  - [ ] 查询 workspace_members
  - [ ] 非成员返回 403
- [ ] 2.8.4 注入上下文
  - [ ] workspaceId
  - [ ] workspaceMemberRole
- [ ] 2.8.5 创建辅助函数
  - [ ] `requireWorkspaceMember(handler)`
  - [ ] `requireWorkspaceAdmin(handler)`（可选）

---

## T2.9 前端 API 客户端扩展

**依赖**: T2.2-T2.7  
**预计时间**: 1 小时

- [ ] 2.9.1 扩展 api.ts
  - [ ] `workspaces.list()`
  - [ ] `workspaces.create(name)`
  - [ ] `workspaces.join(inviteCode)`
  - [ ] `workspaces.get(id)`
  - [ ] `workspaces.members(id)`
- [ ] 2.9.2 TypeScript 类型定义
  - [ ] `Workspace` 接口
  - [ ] `WorkspaceMember` 接口

---

## T2.10 Dashboard 页面

**依赖**: T2.9  
**预计时间**: 2 小时

- [ ] 2.10.1 创建 DashboardPage 组件
- [ ] 2.10.2 路由配置
  - [ ] `/dashboard` 路由
  - [ ] ProtectedRoute 包装
- [ ] 2.10.3 页面布局
  - [ ] 顶部：标题 + 用户信息 + 登出按钮
  - [ ] 主体：工作空间列表
  - [ ] 底部：创建/加入按钮
- [ ] 2.10.4 数据加载
  - [ ] 使用 React Query 获取工作空间列表
  - [ ] Loading 状态
  - [ ] 空状态提示
- [ ] 2.10.5 导航
  - [ ] 点击工作空间卡片进入详情

---

## T2.11 创建工作空间弹窗

**依赖**: T2.9  
**预计时间**: 1.5 小时

- [ ] 2.11.1 创建 CreateWorkspaceDialog 组件
- [ ] 2.11.2 使用 shadcn/ui Dialog
- [ ] 2.11.3 表单
  - [ ] 工作空间名称输入框
  - [ ] 创建按钮
  - [ ] 取消按钮
- [ ] 2.11.4 提交逻辑
  - [ ] 调用 `workspaces.create()`
  - [ ] 成功后显示邀请码
  - [ ] 邀请码可复制
- [ ] 2.11.5 刷新列表
  - [ ] 成功后 invalidate workspaces query

---

## T2.12 加入工作空间弹窗

**依赖**: T2.9  
**预计时间**: 1 小时

- [ ] 2.12.1 创建 JoinWorkspaceDialog 组件
- [ ] 2.12.2 表单
  - [ ] 邀请码输入框（6 位）
  - [ ] 加入按钮
  - [ ] 取消按钮
- [ ] 2.12.3 前端校验
  - [ ] 邀请码长度
  - [ ] 字符格式
- [ ] 2.12.4 提交逻辑
  - [ ] 调用 `workspaces.join()`
  - [ ] 成功后跳转到工作空间
  - [ ] 错误提示（无效邀请码/已是成员）

---

## T2.13 工作空间卡片组件

**依赖**: 无  
**预计时间**: 1 小时

- [ ] 2.13.1 创建 WorkspaceCard 组件
- [ ] 2.13.2 Props
  - [ ] workspace: Workspace 对象
  - [ ] onClick: 点击回调
- [ ] 2.13.3 显示内容
  - [ ] 工作空间名称
  - [ ] 角色标签（管理员/成员）
  - [ ] 成员数量
  - [ ] 加入时间
- [ ] 2.13.4 样式
  - [ ] 使用 shadcn/ui Card
  - [ ] Hover 效果
  - [ ] 响应式布局

---

## T2.14 集成测试

**依赖**: T2.3-T2.13  
**预计时间**: 1 小时

- [ ] 2.14.1 创建工作空间测试
  - [ ] 登录后创建工作空间
  - [ ] 验证邀请码生成
  - [ ] 验证创建者自动成为 admin
- [ ] 2.14.2 加入工作空间测试
  - [ ] 使用邀请码加入
  - [ ] 验证成为 member
  - [ ] 重复加入返回错误
  - [ ] 无效邀请码返回错误
- [ ] 2.14.3 工作空间列表测试
  - [ ] 显示所有加入的工作空间
  - [ ] 角色显示正确
  - [ ] 成员数量正确
- [ ] 2.14.4 多用户测试
  - [ ] 用户 A 创建工作空间
  - [ ] 用户 B 使用邀请码加入
  - [ ] 双方都能看到工作空间

---

## 时间汇总

| 任务 | 预计时间 |
|---|---|
| T2.1 数据库 Schema | 1h |
| T2.2 邀请码生成工具 | 0.5h |
| T2.3 创建工作空间接口 | 1.5h |
| T2.4 加入工作空间接口 | 1h |
| T2.5 获取工作空间列表接口 | 1h |
| T2.6 工作空间详情接口 | 1h |
| T2.7 成员列表接口 | 0.5h |
| T2.8 工作空间权限中间件 | 1h |
| T2.9 前端 API 客户端扩展 | 1h |
| T2.10 Dashboard 页面 | 2h |
| T2.11 创建工作空间弹窗 | 1.5h |
| T2.12 加入工作空间弹窗 | 1h |
| T2.13 工作空间卡片组件 | 1h |
| T2.14 集成测试 | 1h |
| **总计** | **15h** |
