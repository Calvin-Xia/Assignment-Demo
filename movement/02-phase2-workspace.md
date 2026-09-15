# Phase 2: 工作空间

## 目标

实现工作空间创建、邀请码生成、成员加入。

---

## 2.1 数据库 Schema

### 2.1.1 工作空间表

```sql
CREATE TABLE workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  invite_code TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER DEFAULT (unixepoch())
);
```

### 2.1.2 工作空间成员表

```sql
CREATE TABLE workspace_members (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL DEFAULT 'member',
  joined_at INTEGER DEFAULT (unixepoch()),
  UNIQUE(workspace_id, user_id)
);
```

---

## 2.2 创建工作空间 API

### 2.2.1 POST `/api/workspaces`

- [ ] 需要认证（authMiddleware）
- [ ] 接收参数：`name`
- [ ] 生成 6 位随机邀请码（大写字母 + 数字）
- [ ] 创建 workspaces 记录
- [ ] 自动将创建者加入 workspace_members（role = 'admin'）
- [ ] 返回工作空间信息 + 邀请码

**邀请码生成逻辑：**
```typescript
function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 排除易混淆字符
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}
```

**响应格式：**
```json
{
  "id": "uuid",
  "name": "软件工程课程设计",
  "inviteCode": "A3K9X2",
  "role": "admin"
}
```

---

## 2.3 加入工作空间 API

### 2.3.1 POST `/api/workspaces/join`

- [ ] 需要认证
- [ ] 接收参数：`invite_code`
- [ ] 查找工作空间
- [ ] 检查是否已是成员
- [ ] 插入 workspace_members（role = 'member'）
- [ ] 返回工作空间信息

**错误情况：**
- 邀请码不存在
- 已是成员

---

## 2.4 获取工作空间列表 API

### 2.4.1 GET `/api/workspaces`

- [ ] 需要认证
- [ ] 查询当前用户加入的所有工作空间
- [ ] 返回列表（包含角色信息）

**响应格式：**
```json
{
  "workspaces": [
    {
      "id": "uuid",
      "name": "软件工程课程设计",
      "role": "admin",
      "memberCount": 5,
      "joinedAt": 1715625600
    }
  ]
}
```

---

## 2.5 工作空间详情 API

### 2.5.1 GET `/api/workspaces/:id`

- [ ] 需要认证 + 工作空间成员验证
- [ ] 返回工作空间详细信息
- [ ] 包含成员列表（可选）

---

## 2.6 成员列表 API

### 2.6.1 GET `/api/workspaces/:id/members`

- [ ] 需要认证 + 成员验证
- [ ] 返回该工作空间的所有成员

**响应格式：**
```json
{
  "members": [
    {
      "id": "uuid",
      "userId": "uuid",
      "nickname": "张三",
      "role": "admin",
      "joinedAt": 1715625600
    }
  ]
}
```

---

## 2.7 工作空间权限中间件

- [ ] 创建 `workspaceAuthMiddleware` 函数
- [ ] 从路由参数获取 `workspace_id`
- [ ] 验证当前用户是该工作空间成员
- [ ] 注入 `workspaceMemberRole` 到上下文

---

## 2.8 前端 - Dashboard 页面

### 2.8.1 Dashboard 页面 `/dashboard`

- [ ] 显示用户的工作空间列表
- [ ] "创建工作空间" 按钮
- [ ] "加入工作空间" 按钮

### 2.8.2 创建工作空间弹窗

- [ ] 输入工作空间名称
- [ ] 确认创建
- [ ] 创建成功后显示邀请码（可复制）

### 2.8.3 加入工作空间弹窗

- [ ] 输入 6 位邀请码
- [ ] 确认加入
- [ ] 成功后跳转到工作空间

### 2.8.4 工作空间卡片组件

- [ ] 显示名称、角色、成员数
- [ ] 点击进入工作空间

---

## 2.9 测试

- [ ] 创建工作空间，验证邀请码生成
- [ ] 用邀请码加入工作空间
- [ ] 重复加入提示已是成员
- [ ] 无效邀请码提示错误
- [ ] 工作空间列表正确显示
