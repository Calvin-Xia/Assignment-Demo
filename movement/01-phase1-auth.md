# Phase 1: 认证系统

## 目标

实现用户注册、登录、登出、Session 管理。

---

## 1.1 项目初始化

### 1.1.1 创建 Cloudflare Workers 项目

- [ ] 初始化 Workers 项目结构
- [ ] 配置 `wrangler.toml`（D1 绑定、R2 绑定）
- [ ] 设置 TypeScript 配置

### 1.1.2 数据库 Schema

- [ ] 使用 Drizzle 定义 schema（兼容 D1）
- [ ] 创建初始迁移文件
- [ ] 配置 `drizzle.config.ts` 指向 D1

**Schema 定义：**

```sql
-- users 表
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nickname TEXT NOT NULL,
  created_at INTEGER DEFAULT (unixepoch())
);

-- sessions 表
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  is_active INTEGER DEFAULT 1,
  created_at INTEGER DEFAULT (unixepoch()),
  expires_at INTEGER NOT NULL
);
```

---

## 1.2 注册 API

### 1.2.1 POST `/api/auth/register`

- [ ] 接收参数：`username`, `password`, `nickname`
- [ ] 校验：用户名长度 3-20，密码长度 6+
- [ ] 检查用户名是否已存在
- [ ] 密码 SHA-256 hash
- [ ] 插入 users 表
- [ ] 自动创建 session
- [ ] 返回 token + 用户信息

**响应格式：**
```json
{
  "token": "uuid-session-id",
  "user": {
    "id": "uuid",
    "username": "zhangsan",
    "nickname": "张三"
  }
}
```

---

## 1.3 登录 API

### 1.3.1 POST `/api/auth/login`

- [ ] 接收参数：`username`, `password`
- [ ] 查找用户，验证密码 hash
- [ ] 创建 session（expires_at = 7 天后）
- [ ] 返回 token + 用户信息

**错误响应：**
```json
{
  "error": "用户名或密码错误"
}
```

---

## 1.4 登出 API

### 1.4.1 POST `/api/auth/logout`

- [ ] 从 header 获取 token
- [ ] 更新 session：`is_active = 0`
- [ ] 返回成功

---

## 1.5 获取当前用户

### 1.5.1 GET `/api/auth/me`

- [ ] 验证 session 有效性
- [ ] 返回用户信息

---

## 1.6 认证中间件

- [ ] 创建 `authMiddleware` 函数
- [ ] 从 `Authorization: Bearer <token>` 提取 token
- [ ] 查询 sessions 表：`is_active = 1 AND expires_at > now()`
- [ ] 有效则注入 `userId` 到请求上下文
- [ ] 无效则返回 401

---

## 1.7 前端 - 登录/注册页面

### 1.7.1 AuthProvider

- [ ] 创建 React Context
- [ ] 管理 token（localStorage 存储）
- [ ] 提供 `login`, `register`, `logout`, `user` 方法

### 1.7.2 登录页 `/login`

- [ ] 用户名、密码输入框
- [ ] 登录按钮
- [ ] "没有账号？去注册" 链接

### 1.7.3 注册页 `/register`

- [ ] 用户名、密码、昵称输入框
- [ ] 注册按钮
- [ ] "已有账号？去登录" 链接

### 1.7.4 ProtectedRoute

- [ ] 路由守卫组件
- [ ] 未登录重定向到 `/login`

---

## 1.8 测试

- [ ] 注册新用户
- [ ] 登录已注册用户
- [ ] 登出后 token 失效
- [ ] 过期 session 无法访问
