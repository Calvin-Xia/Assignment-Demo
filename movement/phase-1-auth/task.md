# Phase 1: 认证系统 - 任务清单

> **状态**：✅ 完成
> 这是当初的实现计划，保留作为设计与取舍的记录。**当前进度请以 [`phase-1-auth/checklist.md`](./checklist.md) 为准**，
> 其中每一项都标注了验证方式。验证方式：`npm run test:worker`（24 项相关用例）+ `npm run test:e2e`。
> 实现与原计划的差异见 [`00-overview.md`](./00-overview.md) 的「与原计划的偏差」。

## 任务依赖关系图

```
T1.1 项目初始化
  ├── T1.2 数据库 Schema
  │     └── T1.3 认证 API
  │           ├── T1.4 注册接口
  │           ├── T1.5 登录接口
  │           ├── T1.6 登出接口
  │           └── T1.7 获取当前用户
  └── T1.8 认证中间件 (依赖 T1.2)
        └── T1.9 前端页面 (依赖 T1.3-T1.8)
              ├── T1.10 AuthProvider
              ├── T1.11 登录页
              ├── T1.12 注册页
              └── T1.13 ProtectedRoute
```

---

## T1.1 项目初始化

**依赖**: 无  
**预计时间**: 2 小时

- [ ] 1.1.1 初始化 Cloudflare Workers 项目
  - [ ] 创建 `worker/` 目录
  - [ ] 运行 `npm create cloudflare@latest`
  - [ ] 选择 TypeScript 模板
- [ ] 1.1.2 配置 `wrangler.toml`
  - [ ] 设置项目名称
  - [ ] 配置 D1 绑定（占位，后续填入实际 ID）
  - [ ] 配置 R2 绑定（占位）
- [ ] 1.1.3 安装依赖
  - [ ] `drizzle-orm`
  - [ ] `@cloudflare/workers-types`
  - [ ] `better-sqlite3`（本地开发用）
- [ ] 1.1.4 配置 TypeScript
  - [ ] 创建 `tsconfig.json`
  - [ ] 配置 D1 类型支持

---

## T1.2 数据库 Schema

**依赖**: T1.1  
**预计时间**: 1.5 小时

- [ ] 1.2.1 定义 users 表 Schema
  - [ ] id: TEXT PRIMARY KEY
  - [ ] username: TEXT NOT NULL UNIQUE
  - [ ] password_hash: TEXT NOT NULL
  - [ ] nickname: TEXT NOT NULL
  - [ ] created_at: INTEGER DEFAULT (unixepoch())
- [ ] 1.2.2 定义 sessions 表 Schema
  - [ ] id: TEXT PRIMARY KEY
  - [ ] user_id: TEXT NOT NULL REFERENCES users(id)
  - [ ] is_active: INTEGER DEFAULT 1
  - [ ] created_at: INTEGER DEFAULT (unixepoch())
  - [ ] expires_at: INTEGER NOT NULL
- [ ] 1.2.3 创建 Drizzle 配置
  - [ ] 创建 `drizzle.config.ts`
  - [ ] 配置 D1 方言
- [ ] 1.2.4 生成迁移文件
  - [ ] 运行 `drizzle-kit generate`
  - [ ] 检查生成的 SQL

---

## T1.3 认证工具函数

**依赖**: T1.2  
**预计时间**: 1 小时

- [ ] 1.3.1 实现密码 hash 函数
  - [ ] 使用 Web Crypto API 的 SHA-256
  - [ ] 输入：明文密码
  - [ ] 输出：hex 字符串
- [ ] 1.3.2 实现 UUID 生成函数
  - [ ] 使用 `crypto.randomUUID()`
- [ ] 1.3.3 实现 session token 生成
  - [ ] 使用 `crypto.randomUUID()`

---

## T1.4 注册接口

**依赖**: T1.3  
**预计时间**: 1.5 小时

- [ ] 1.4.1 创建 `/api/auth/register` 路由
- [ ] 1.4.2 参数校验
  - [ ] username: 3-20 字符，只允许字母数字下划线
  - [ ] password: 6+ 字符
  - [ ] nickname: 1-20 字符
- [ ] 1.4.3 检查用户名唯一性
  - [ ] 查询 users 表
  - [ ] 存在则返回 409 错误
- [ ] 1.4.4 创建用户记录
  - [ ] 生成 UUID
  - [ ] 密码 hash
  - [ ] 插入 users 表
- [ ] 1.4.5 自动创建 session
  - [ ] 生成 session token
  - [ ] 设置过期时间（7 天）
  - [ ] 插入 sessions 表
- [ ] 1.4.6 返回响应
  - [ ] token
  - [ ] user 对象（不含 password_hash）

---

## T1.5 登录接口

**依赖**: T1.3  
**预计时间**: 1 小时

- [ ] 1.5.1 创建 `/api/auth/login` 路由
- [ ] 1.5.2 查询用户
  - [ ] 按 username 查找
  - [ ] 不存在返回 401
- [ ] 1.5.3 验证密码
  - [ ] 对输入密码做 hash
  - [ ] 与数据库中的 hash 比对
  - [ ] 不匹配返回 401
- [ ] 1.5.4 创建 session
  - [ ] 生成 token
  - [ ] 设置过期时间（7 天）
- [ ] 1.5.5 返回响应

---

## T1.6 登出接口

**依赖**: T1.8  
**预计时间**: 0.5 小时

- [ ] 1.6.1 创建 `/api/auth/logout` 路由
- [ ] 1.6.2 需要认证（使用 authMiddleware）
- [ ] 1.6.3 软删除 session
  - [ ] 更新 `is_active = 0`
- [ ] 1.6.4 返回成功响应

---

## T1.7 获取当前用户

**依赖**: T1.8  
**预计时间**: 0.5 小时

- [ ] 1.7.1 创建 `/api/auth/me` 路由
- [ ] 1.7.2 需要认证
- [ ] 1.7.3 查询用户信息
- [ ] 1.7.4 返回用户对象（不含 password_hash）

---

## T1.8 认证中间件

**依赖**: T1.2  
**预计时间**: 1 小时

- [ ] 1.8.1 创建 `authMiddleware` 函数
- [ ] 1.8.2 提取 token
  - [ ] 从 `Authorization: Bearer <token>` header
  - [ ] 无 token 返回 401
- [ ] 1.8.3 验证 session
  - [ ] 查询 sessions 表
  - [ ] 条件：`is_active = 1 AND expires_at > unixepoch()`
  - [ ] 无效返回 401
- [ ] 1.8.4 注入上下文
  - [ ] 将 `userId` 添加到请求上下文
- [ ] 1.8.5 创建辅助函数
  - [ ] `requireAuth(handler)` - 包装需要认证的路由

---

## T1.9 前端项目搭建

**依赖**: T1.1  
**预计时间**: 1 小时

- [ ] 1.9.1 初始化 Vite + React 项目
  - [ ] 使用现有项目结构或新建
  - [ ] 配置 TypeScript
- [ ] 1.9.2 安装依赖
  - [ ] `@tanstack/react-query`
  - [ ] `react-router-dom`
  - [ ] `tailwindcss`
  - [ ] `shadcn/ui`
- [ ] 1.9.3 配置 API 基础路径
  - [ ] 创建 `.env` 文件
  - [ ] `VITE_API_URL=http://localhost:8787`

---

## T1.10 AuthProvider

**依赖**: T1.9  
**预计时间**: 1.5 小时

- [ ] 1.10.1 创建 AuthContext
  - [ ] 定义类型：`user`, `token`, `login`, `register`, `logout`
- [ ] 1.10.2 实现 AuthProvider 组件
  - [ ] 初始化：从 localStorage 读取 token
  - [ ] 提供 login 方法
  - [ ] 提供 register 方法
  - [ ] 提供 logout 方法
- [ ] 1.10.3 实现 useAuth hook
  - [ ] 导出 context 消费函数
- [ ] 1.10.4 Token 管理
  - [ ] 登录/注册成功后存入 localStorage
  - [ ] 登出时清除
  - [ ] 请求时自动添加 Authorization header

---

## T1.11 登录页

**依赖**: T1.10  
**预计时间**: 1 小时

- [ ] 1.11.1 创建 LoginPage 组件
- [ ] 1.11.2 表单实现
  - [ ] 用户名输入框
  - [ ] 密码输入框
  - [ ] 登录按钮
  - [ ] "去注册" 链接
- [ ] 1.11.3 表单提交
  - [ ] 调用 `login()` 方法
  - [ ] 成功后跳转 `/dashboard`
  - [ ] 错误提示显示
- [ ] 1.11.4 样式
  - [ ] 使用 shadcn/ui 组件
  - [ ] 居中布局

---

## T1.12 注册页

**依赖**: T1.10  
**预计时间**: 1 小时

- [ ] 1.12.1 创建 RegisterPage 组件
- [ ] 1.12.2 表单实现
  - [ ] 用户名输入框
  - [ ] 密码输入框
  - [ ] 昵称输入框
  - [ ] 注册按钮
  - [ ] "去登录" 链接
- [ ] 1.12.3 前端校验
  - [ ] 用户名格式
  - [ ] 密码长度
  - [ ] 昵称非空
- [ ] 1.12.4 表单提交
  - [ ] 调用 `register()` 方法
  - [ ] 成功后跳转 `/dashboard`
  - [ ] 错误提示

---

## T1.13 ProtectedRoute

**依赖**: T1.10  
**预计时间**: 0.5 小时

- [ ] 1.13.1 创建 ProtectedRoute 组件
- [ ] 1.13.2 检查认证状态
  - [ ] 从 AuthContext 获取 user
  - [ ] 未登录重定向到 `/login`
- [ ] 1.13.3 包装受保护路由
  - [ ] `/dashboard`
  - [ ] `/workspace/:id`

---

## T1.14 集成测试

**依赖**: T1.4-T1.13  
**预计时间**: 1 小时

- [ ] 1.14.1 测试注册流程
  - [ ] 正常注册
  - [ ] 重复用户名
  - [ ] 参数校验失败
- [ ] 1.14.2 测试登录流程
  - [ ] 正常登录
  - [ ] 密码错误
  - [ ] 用户不存在
- [ ] 1.14.3 测试登出流程
  - [ ] 登出后请求返回 401
- [ ] 1.14.4 测试 token 过期
  - [ ] 手动修改过期时间
  - [ ] 验证过期后无法访问

---

## 时间汇总

| 任务 | 预计时间 |
|---|---|
| T1.1 项目初始化 | 2h |
| T1.2 数据库 Schema | 1.5h |
| T1.3 认证工具函数 | 1h |
| T1.4 注册接口 | 1.5h |
| T1.5 登录接口 | 1h |
| T1.6 登出接口 | 0.5h |
| T1.7 获取当前用户 | 0.5h |
| T1.8 认证中间件 | 1h |
| T1.9 前端项目搭建 | 1h |
| T1.10 AuthProvider | 1.5h |
| T1.11 登录页 | 1h |
| T1.12 注册页 | 1h |
| T1.13 ProtectedRoute | 0.5h |
| T1.14 集成测试 | 1h |
| **总计** | **15h** |
