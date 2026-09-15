# Phase 4: 部署与优化

## 目标

部署到 Cloudflare，完成生产环境配置。

---

## 4.1 Cloudflare 配置

### 4.1.1 D1 数据库

- [ ] 创建 D1 数据库
- [ ] 配置 `wrangler.toml` 绑定

```toml
[[d1_databases]]
binding = "DB"
database_name = "assignment-db"
database_id = "xxx"
```

- [ ] 运行迁移创建表结构

### 4.1.2 R2 存储桶

- [ ] 创建 R2 bucket
- [ ] 配置绑定

```toml
[[r2_buckets]]
binding = "FILES"
bucket_name = "assignment-files"
```

### 4.1.3 Workers 配置

- [ ] 配置路由
- [ ] 设置环境变量（JWT secret 等）

---

## 4.2 前端部署

### 4.2.1 Cloudflare Pages

- [ ] 连接 GitHub 仓库
- [ ] 配置构建命令：`npm run build`
- [ ] 配置输出目录：`dist`

### 4.2.2 环境变量

- [ ] `VITE_API_URL`：Workers API 地址

### 4.2.3 路由配置

- [ ] SPA fallback：所有路由返回 `index.html`

---

## 4.3 CORS 配置

- [ ] Workers 中配置 CORS
- [ ] 允许前端域名

```typescript
const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://assignment.pages.dev',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}
```

---

## 4.4 自定义域名（可选）

- [ ] 配置 `assignment.yourdomain.com` 指向 Pages
- [ ] 配置 `api.assignment.yourdomain.com` 指向 Workers

---

## 4.5 数据迁移（如需要）

- [ ] 编写脚本从旧 .db 文件导出数据
- [ ] 转换格式适配新 schema
- [ ] 导入 D1

---

## 4.6 性能优化

- [ ] React Query 缓存配置
- [ ] 图片/文件 CDN 配置
- [ ] 代码分割（lazy loading）

---

## 4.7 监控

- [ ] Cloudflare Analytics 启用
- [ ] 错误监控（可选：Sentry）

---

## 4.8 上线检查清单

- [ ] 注册流程正常
- [ ] 登录/登出正常
- [ ] 创建工作空间 + 邀请码
- [ ] 加入工作空间
- [ ] 作业 CRUD
- [ ] 任务 CRUD + 拖拽
- [ ] 文件上传下载
- [ ] 多用户协作测试
- [ ] 移动端适配（基本）

---

## 4.9 后续可扩展

- [ ] WebSocket 实时更新
- [ ] 邮件通知
- [ ] 移动端 PWA
- [ ] 暗色模式
