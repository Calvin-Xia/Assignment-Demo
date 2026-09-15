# Phase 3: 功能迁移 - 任务清单

> **状态**：✅ 完成
> 这是当初的实现计划，保留作为设计与取舍的记录。**当前进度请以 [`phase-3-migration/checklist.md`](./checklist.md) 为准**，
> 其中每一项都标注了验证方式。验证方式：`npm run test:worker`（90 项相关用例）+ `npm run test:e2e`。
> 实现与原计划的差异见 [`00-overview.md`](./00-overview.md) 的「与原计划的偏差」。

## 任务依赖关系图

```
T3.1 Schema 迁移 (依赖 Phase 2)
  ├── T3.2 作业 API
  ├── T3.3 任务 API
  ├── T3.4 评论 API
  └── T3.5 文件上传 API (R2)
        └── T3.6 前端迁移
              ├── T3.7 API 客户端
              ├── T3.8 Hook 改造
              ├── T3.9 看板页面
              └── T3.10 其他页面
```

---

## T3.1 Schema 迁移

**依赖**: Phase 2 完成  
**预计时间**: 1.5 小时

- [ ] 3.1.1 修改 assignments 表
  - [ ] 添加 workspace_id 字段
  - [ ] 外键引用 workspaces(id)
  - [ ] created_by 改为引用 users(id)
- [ ] 3.1.2 修改 tasks 表
  - [ ] assignee_id 改为引用 users(id)
- [ ] 3.1.3 创建 resources 表
  - [ ] 所有字段定义
  - [ ] 外键引用 tasks(id) ON DELETE CASCADE
- [ ] 3.1.4 修改 comments 表
  - [ ] member_id 改为 user_id
  - [ ] 外键引用 users(id)
- [ ] 3.1.5 生成迁移
  - [ ] 运行 `drizzle-kit generate`
  - [ ] 检查 SQL 正确性

---

## T3.2 作业 API

**依赖**: T3.1  
**预计时间**: 2 小时

- [ ] 3.2.1 获取作业列表
  - [ ] `GET /api/workspaces/:wid/assignments`
  - [ ] 需要认证 + 成员验证
  - [ ] 支持 isArchived 筛选
  - [ ] 按 updated_at 排序
- [ ] 3.2.2 创建作业
  - [ ] `POST /api/workspaces/:wid/assignments`
  - [ ] 需要认证 + 成员验证
  - [ ] 参数：title, description, courseName, deadline
  - [ ] created_by 设为当前用户
- [ ] 3.2.3 更新作业
  - [ ] `PUT /api/assignments/:id`
  - [ ] 需要认证 + 验证用户属于该工作空间
  - [ ] 可更新字段：title, description, deadline, isArchived
- [ ] 3.2.4 删除作业
  - [ ] `DELETE /api/assignments/:id`
  - [ ] 需要认证 + 验证权限
  - [ ] 级联删除任务、资源、评论

---

## T3.3 任务 API

**依赖**: T3.1  
**预计时间**: 2 小时

- [ ] 3.3.1 获取任务列表
  - [ ] `GET /api/assignments/:aid/tasks`
  - [ ] 需要认证
  - [ ] 包含负责人信息（JOIN users）
  - [ ] 按 order 排序
- [ ] 3.3.2 创建任务
  - [ ] `POST /api/assignments/:aid/tasks`
  - [ ] 参数：title, description, assigneeId, dueAt
  - [ ] 默认状态 todo
  - [ ] 默认 order 为最大值 + 1
- [ ] 3.3.3 更新任务
  - [ ] `PUT /api/tasks/:id`
  - [ ] 可更新：title, description, status, assigneeId, dueAt
  - [ ] 状态校验（只能是 todo/in_progress/review/done）
- [ ] 3.3.4 任务排序
  - [ ] `PUT /api/tasks/:id/reorder`
  - [ ] 参数：newOrder（REAL 值）
  - [ ] 更新 order 字段
- [ ] 3.3.5 删除任务
  - [ ] `DELETE /api/tasks/:id`
  - [ ] 级联删除资源和评论

---

## T3.4 评论 API

**依赖**: T3.1  
**预计时间**: 1 小时

- [ ] 3.4.1 获取评论列表
  - [ ] `GET /api/tasks/:tid/comments`
  - [ ] 需要认证
  - [ ] 包含用户昵称（JOIN users）
  - [ ] 按 created_at 排序
- [ ] 3.4.2 添加评论
  - [ ] `POST /api/tasks/:tid/comments`
  - [ ] 参数：content
  - [ ] user_id 设为当前用户

---

## T3.5 文件上传 API (R2)

**依赖**: T3.1  
**预计时间**: 2 小时

- [ ] 3.5.1 上传文件
  - [ ] `POST /api/tasks/:tid/resources`
  - [ ] 接收 multipart/form-data
  - [ ] 上传到 R2 bucket
  - [ ] 记录元数据到 resources 表
  - [ ] 返回文件访问 URL
- [ ] 3.5.2 删除文件
  - [ ] `DELETE /api/resources/:id`
  - [ ] 删除 R2 文件
  - [ ] 删除 resources 记录
- [ ] 3.5.3 下载文件
  - [ ] `GET /api/resources/:id/download`
  - [ ] 从 R2 获取文件
  - [ ] 返回文件流
  - [ ] 设置正确的 Content-Type

---

## T3.6 前端 API 客户端

**依赖**: T3.2-T3.5  
**预计时间**: 1.5 小时

- [ ] 3.6.1 扩展 api.ts
  - [ ] assignments.list(wid)
  - [ ] assignments.create(wid, data)
  - [ ] assignments.update(id, data)
  - [ ] assignments.delete(id)
  - [ ] tasks.list(aid)
  - [ ] tasks.create(aid, data)
  - [ ] tasks.update(id, data)
  - [ ] tasks.reorder(id, newOrder)
  - [ ] tasks.delete(id)
  - [ ] comments.list(tid)
  - [ ] comments.create(tid, content)
  - [ ] resources.upload(tid, file)
  - [ ] resources.delete(id)
- [ ] 3.6.2 TypeScript 类型
  - [ ] Assignment 接口
  - [ ] Task 接口
  - [ ] Comment 接口
  - [ ] Resource 接口
- [ ] 3.6.3 文件上传工具函数
  - [ ] FormData 构建
  - [ ] 进度回调（可选）

---

## T3.7 Hook 改造

**依赖**: T3.6  
**预计时间**: 2 小时

- [ ] 3.7.1 改造 useAssignments
  - [ ] 移除 window.api 调用
  - [ ] 使用 React Query
  - [ ] 实现 CRUD 操作
- [ ] 3.7.2 改造 useTasks
  - [ ] 移除 window.api 调用
  - [ ] 使用 React Query
  - [ ] 实现 CRUD + 排序
  - [ ] 乐观更新
- [ ] 3.7.3 改造 useComments（如存在）
  - [ ] 使用 React Query
  - [ ] 实现列表 + 创建
- [ ] 3.7.4 创建 useResources
  - [ ] 上传功能
  - [ ] 删除功能
  - [ ] 下载链接

---

## T3.8 看板页面迁移

**依赖**: T3.7  
**预计时间**: 3 小时

- [ ] 3.8.1 复用 Board 组件
  - [ ] 从现有代码迁移 Board.tsx
  - [ ] 更新数据源（使用新 hook）
- [ ] 3.8.2 任务卡片组件
  - [ ] 迁移 TaskCard.tsx
  - [ ] 更新数据绑定
- [ ] 3.8.3 拖拽排序
  - [ ] 实现拖拽逻辑
  - [ ] 乐观更新 order
  - [ ] 调用 reorder API
- [ ] 3.8.4 任务详情弹窗
  - [ ] 迁移 TaskDetailDialog
  - [ ] 更新状态流转
  - [ ] 更新负责人选择
- [ ] 3.8.5 任务创建
  - [ ] 创建任务表单
  - [ ] 调用创建 API

---

## T3.9 工作空间页面

**依赖**: T3.7  
**预计时间**: 2 小时

- [ ] 3.9.1 创建 WorkspacePage
  - [ ] 路由 `/workspace/:id`
  - [ ] ProtectedRoute 包装
- [ ] 3.9.2 页面布局
  - [ ] 顶部：工作空间名称 + 成员数 + 邀请码显示
  - [ ] 主体：作业列表
  - [ ] 侧边：成员列表（可选）
- [ ] 3.9.3 作业列表
  - [ ] 显示所有作业
  - [ ] 筛选（进行中/已归档）
  - [ ] 点击进入看板
- [ ] 3.9.4 创建作业
  - [ ] 创建作业弹窗/表单
  - [ ] 调用创建 API

---

## T3.10 评论功能

**依赖**: T3.7  
**预计时间**: 1.5 小时

- [ ] 3.10.1 评论列表组件
  - [ ] 显示评论内容
  - [ ] 显示用户昵称
  - [ ] 显示时间
- [ ] 3.10.2 添加评论
  - [ ] 评论输入框
  - [ ] 提交按钮
  - [ ] 调用创建 API

---

## T3.11 文件上传功能

**依赖**: T3.7  
**预计时间**: 2 小时

- [ ] 3.11.1 文件上传组件
  - [ ] 文件选择
  - [ ] 上传进度
  - [ ] 上传按钮
- [ ] 3.11.2 资源列表
  - [ ] 显示已上传文件
  - [ ] 下载链接
  - [ ] 删除按钮
- [ ] 3.11.3 链接资源
  - [ ] 添加链接表单
  - [ ] 链接显示

---

## T3.12 集成测试

**依赖**: T3.8-T3.11  
**预计时间**: 2 小时

- [ ] 3.12.1 作业流程测试
  - [ ] 创建作业
  - [ ] 编辑作业
  - [ ] 归档作业
  - [ ] 删除作业
- [ ] 3.12.2 任务流程测试
  - [ ] 创建任务
  - [ ] 分配负责人
  - [ ] 修改状态
  - [ ] 拖拽排序
  - [ ] 删除任务
- [ ] 3.12.3 评论测试
  - [ ] 添加评论
  - [ ] 查看评论列表
- [ ] 3.12.4 文件测试
  - [ ] 上传文件
  - [ ] 下载文件
  - [ ] 删除文件
- [ ] 3.12.5 多用户协作测试
  - [ ] 用户 A 创建任务
  - [ ] 用户 B 修改任务状态
  - [ ] 双方都能看到更新

---

## 时间汇总

| 任务 | 预计时间 |
|---|---|
| T3.1 Schema 迁移 | 1.5h |
| T3.2 作业 API | 2h |
| T3.3 任务 API | 2h |
| T3.4 评论 API | 1h |
| T3.5 文件上传 API | 2h |
| T3.6 前端 API 客户端 | 1.5h |
| T3.7 Hook 改造 | 2h |
| T3.8 看板页面迁移 | 3h |
| T3.9 工作空间页面 | 2h |
| T3.10 评论功能 | 1.5h |
| T3.11 文件上传功能 | 2h |
| T3.12 集成测试 | 2h |
| **总计** | **22.5h** |
