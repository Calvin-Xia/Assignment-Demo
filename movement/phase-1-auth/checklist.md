# Phase 1: 认证系统 - 验证清单

**状态：✅ 完成**
验证方式：`npm run test:worker`（`worker/test/auth.test.ts`、`worker/test/lib.test.ts`）+ `npm run test:e2e` 第 1、11、12 节。

---

## T1.1 项目初始化

### 1.1.1 Workers 项目
- [x] `worker/` 目录存在
- [x] `wrangler.toml` 存在且格式正确（含 D1 与 R2 绑定、`CORS_ORIGINS` 变量）
- [x] `npm run dev:worker` 能启动本地开发服务器（实测监听 `127.0.0.1:8787`）
- [x] 访问 `/api/health` 返回 `{"status":"ok"}`

### 1.1.2 配置验证
- [x] D1 绑定配置存在（`[[d1_databases]]`，`migrations_dir = "drizzle/migrations"`）
- [x] R2 绑定配置存在（`[[r2_buckets]]`，binding `FILES`）
- [x] TypeScript 配置正确（`npm --prefix worker run typecheck` 无错误）

### 1.1.3 依赖检查
- [x] `drizzle-orm` 已安装
- [x] 类型由 `wrangler types` 生成的 `worker-configuration.d.ts` 提供（已取代 `@cloudflare/workers-types`，后者已移除）
- [x] `package.json` 包含 `dev` / `deploy` / `test` / `typecheck` 脚本

---

## T1.2 数据库 Schema

### 1.2.1 users 表
- [x] 定义在 `worker/src/db/schema.ts`
- [x] 字段完整：`id` / `username` / `password_hash` / `nickname` / `created_at`
- [x] `username` 有 UNIQUE 约束（`users_username_unique`）
- [x] `created_at` 默认 `(unixepoch())`

### 1.2.2 sessions 表
- [x] 字段完整：`id` / `user_id` / `is_active` / `created_at` / `expires_at`
- [x] 外键 `user_id` 引用 `users.id`，删除级联
- [x] `is_active` 默认 1
- [x] 额外增加 `sessions_user_id_idx` 索引

### 1.2.3 迁移文件
- [x] `drizzle-kit generate` 执行成功（`0000_good_scalphunter.sql`，19 条语句）
- [x] 位于 `worker/drizzle/migrations/`
- [x] 本地执行成功：`npm run worker:migrate:local`

---

## T1.3 认证工具函数

### 1.3.1 密码 hash
- [x] `hashPassword(password)` 存在，返回 `salt:hash`
- [x] 使用 **PBKDF2-SHA256**（非计划中的纯 SHA-256，理由见 overview 的偏差说明）
- [x] 输出为定长 hex（盐 32 位 + 哈希 64 位十六进制）
- [x] 相同输入产生**不同**输出（每用户随机盐），且都能校验通过 — `lib.test.ts` 覆盖

### 1.3.2 UUID 生成
- [x] 使用运行时 `crypto.randomUUID()`（Workers 原生），无需额外封装
- [x] 标准 UUID 格式，每次调用不同

### 1.3.3 Session token
- [x] `createSession()` 使用 `crypto.randomUUID()` 生成 token

### 1.3.4 密码校验
- [x] `verifyPassword()` 对畸形存量哈希返回 `false` 而非抛错
- [x] 比较为常量时间（`crypto.subtle.timingSafeEqual`，带降级实现）
- [x] 支持 Unicode 密码（「密码🔒测试」用例）

---

## T1.4 注册接口

### 1.4.1 路由配置
- [x] `POST /api/auth/register`（挂载于 `/api/auth`）
- [x] 返回 JSON 格式响应

### 1.4.2 参数校验
- [x] 缺少 username → 400
- [x] username < 3 字符 → 400
- [x] username > 30 字符 → 400
- [x] username 含特殊字符 → 400
- [x] 缺少 password → 400
- [x] password < 8 字符 → 400（原计划写 6+，实现收紧为 8+）
- [x] 缺少 nickname → 400
- [x] username / nickname 自动 trim

### 1.4.3 业务逻辑
- [x] 正常注册返回 201 + token + user
- [x] 重复 username → 409
- [x] 并发注册同一用户名时的唯一约束冲突也映射为 409（而非 500）
- [x] 密码不以明文存储
- [x] session 记录已创建，`expires_at` 为 7 天后

### 1.4.4 响应格式
- [x] 包含 `token` 与 `user`
- [x] `user` 不包含 `password_hash`（有专门断言）

---

## T1.5 登录接口

### 1.5.1 路由配置
- [x] `POST /api/auth/login`

### 1.5.2 业务逻辑
- [x] 正确用户名密码 → 200 + token + user
- [x] 错误密码 → 401
- [x] 不存在的用户名 → 401，且**错误信息与错误密码完全一致**（防用户名枚举）
- [x] 登录成功创建新 session
- [x] 旧 session 不受影响（多设备登录，有测试）

### 1.5.3 响应格式
- [x] 与注册接口一致

---

## T1.6 登出接口

### 1.6.1 路由配置
- [x] `POST /api/auth/logout`，需要认证（无 token → 401）

### 1.6.2 业务逻辑
- [x] 登出后该 session 的 `is_active` 变为 0
- [x] 返回 200
- [x] 登出后同一 token 请求 → 401
- [x] 其他设备的 session 仍然有效（有测试）

---

## T1.7 获取当前用户

### 1.7.1 路由配置
- [x] `GET /api/auth/me`，需要认证

### 1.7.2 响应格式
- [x] 返回当前用户信息
- [x] 不包含 `password_hash`
- [x] 无效 token → 401

---

## T1.8 认证中间件

### 1.8.1 Token 提取
- [x] 从 `Authorization: Bearer <token>` 提取
- [x] scheme 大小写不敏感（`bearer` / `BEARER` 均可）
- [x] 容忍多余空格
- [x] 无 header / 格式错误 → 401

### 1.8.2 Session 验证
- [x] 查询 sessions 并 join users
- [x] 条件为 `is_active = 1 AND expires_at > now`
- [x] 无效 session → 401

### 1.8.3 上下文注入
- [x] 注入 `user`（`c.set('user', ...)`），后续 handler 可 `c.get('user')`

### 1.8.4 辅助函数
- [x] `authMiddleware`（Hono `createMiddleware`）
- [x] **按路由挂载**而非 `use('*')`：避免未知 `/api/*` 路径被误判为 401
- [x] `extractBearerToken()` 为纯函数并有单元测试

### 1.8.5 错误路由
- [x] 未知路径返回 **404 JSON**（不是 401）
- [x] 未捕获异常返回 500 JSON（`app.onError`）

---

## T1.9 前端项目搭建

### 1.9.1 项目结构
- [x] `src/` 存在，`vite.config.ts` 正确（固定 `127.0.0.1:5175`、`strictPort`、`/api` 代理）
- [x] `tsconfig.json` 严格模式，`@/*` 别名

### 1.9.2 依赖检查
- [x] `@tanstack/react-query` / `react-router-dom` / `tailwindcss` 均已安装

### 1.9.3 环境变量
- [x] `.env` 中 `VITE_API_URL` 已设置，`.env.example` 已同步

---

## T1.10 AuthProvider

### 1.10.1 Context 定义
- [x] `src/contexts/auth-context.tsx` 类型完整（user / isLoading / isAuthenticated）

### 1.10.2 AuthProvider 组件
- [x] 渲染 children
- [x] 初始从 localStorage 读 token 并请求 `/api/auth/me`
- [x] login / register / logout 均实现

### 1.10.3 useAuth hook
- [x] 导出正确，Provider 外使用会抛错

### 1.10.4 Token 管理
- [x] 登录成功后写入 localStorage（key：`auth_token`）
- [x] 登出时移除
- [x] API 请求自动附加 `Authorization` header（有单元测试）
- [x] **仅 401 清除 token**；5xx/网络错误保留，避免瞬时故障静默登出（有测试）
- [x] 401 时通过 `auth:unauthorized` 事件通知 Provider 清缓存并跳转登录

---

## T1.11 登录页

### 1.11.1 组件渲染
- [x] `/login` 可访问，含用户名 / 密码输入框、登录按钮、「去注册」链接

### 1.11.2 表单功能
- [x] 提交触发 API 调用

### 1.11.3 错误处理
- [x] 登录失败显示服务端错误信息

### 1.11.4 成功处理
- [x] 成功跳转首页并更新 AuthContext

---

## T1.12 注册页

### 1.12.1 组件渲染
- [x] `/register` 含用户名 / 密码 / 确认密码 / 昵称与「去登录」链接

### 1.12.2 前端校验
- [x] 用户名 3-30 字符且仅字母数字下划线
- [x] 密码 8+
- [x] 两次密码一致
- [x] 昵称非空且 ≤ 50

### 1.12.3 表单提交
- [x] 校验通过后调用 API；成功跳转首页，失败显示错误

---

## T1.13 ProtectedRoute

### 1.13.1 组件逻辑
- [x] 已登录正常渲染；未登录重定向 `/login`（携带 `state.from`）
- [x] 加载中显示 spinner，避免刷新时误跳登录页

### 1.13.2 路由配置
- [x] 所有业务路由均包在 `ProtectedLayout` 内

---

## T1.14 集成测试

- [x] 1.14.1 注册测试 — E2E 第 1 节
- [x] 1.14.2 登录测试 — E2E 第 11 节（重新登录）
- [x] 1.14.3 登出测试 — E2E 第 12 节（跳转 / 本地清除 / 路由拦截 / 服务端失效 / 多设备隔离）
- [x] 1.14.4 Token 失效测试 — E2E 第 11 节（写入无效 token 后刷新被重定向到 `/login`）

---

## 完成标准

- [x] 所有 API 接口测试通过（24 项 auth + 相关纯函数用例）
- [x] 前端页面功能正常（E2E 覆盖）
- [x] 认证流程完整（注册 → 使用 → 登出 → 重新登录）
- [x] 错误处理完善（用户名枚举防护、并发注册 409、畸形哈希不抛错）
- [x] 无 TypeScript 错误
