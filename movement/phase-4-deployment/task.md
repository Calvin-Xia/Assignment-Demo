# Phase 4: 部署与优化 - 任务清单

> **状态**：⚠️ 部分完成（代码与本地全链路已就绪；云端部署待账号操作）
> 这是当初的实现计划，保留作为设计与取舍的记录。**当前进度请以 [`phase-4-deployment/checklist.md`](./checklist.md) 为准**，
> 其中每一项都标注了验证方式。验证方式：见下方清单中逐项的说明。
> 实现与原计划的差异见 [`00-overview.md`](./00-overview.md) 的「与原计划的偏差」。

## 任务依赖关系图

```
T4.1 Cloudflare 配置 (依赖 Phase 3)
  ├── T4.2 D1 数据库
  ├── T4.3 R2 存储桶
  └── T4.4 Workers 配置
        └── T4.5 前端部署
              ├── T4.6 Pages 配置
              ├── T4.7 环境变量
              └── T4.8 路由配置
                    └── T4.9 CORS 配置
                          └── T4.10 自定义域名（可选）
                                └── T4.11 数据迁移（如需要）
                                      └── T4.12 性能优化
                                            └── T4.13 监控配置
                                                  └── T4.14 上线检查
```

---

## T4.1 Cloudflare 账号配置

**依赖**: Phase 3 完成  
**预计时间**: 0.5 小时

- [ ] 4.1.1 注册/登录 Cloudflare 账号
- [ ] 4.1.2 安装 Wrangler CLI
  - [ ] `npm install -g wrangler`
  - [ ] `wrangler login`
- [ ] 4.1.3 验证账号权限
  - [ ] `wrangler whoami`

---

## T4.2 D1 数据库配置

**依赖**: T4.1  
**预计时间**: 0.5 小时

- [ ] 4.2.1 创建 D1 数据库
  - [ ] `wrangler d1 create assignment-db`
  - [ ] 记录 database_id
- [ ] 4.2.2 更新 wrangler.toml
  - [ ] 填入实际 database_id
- [ ] 4.2.3 执行迁移
  - [ ] `wrangler d1 migrations apply assignment-db`
  - [ ] 验证表结构

---

## T4.3 R2 存储桶配置

**依赖**: T4.1  
**预计时间**: 0.5 小时

- [ ] 4.3.1 创建 R2 bucket
  - [ ] `wrangler r2 bucket create assignment-files`
- [ ] 4.3.2 更新 wrangler.toml
  - [ ] 添加 R2 绑定配置
- [ ] 4.3.3 配置 CORS（如需要）
  - [ ] 允许前端域名访问

---

## T4.4 Workers 部署

**依赖**: T4.2, T4.3  
**预计时间**: 1 小时

- [ ] 4.4.1 配置 wrangler.toml
  - [ ] 项目名称
  - [ ] 兼容性日期
  - [ ] D1 绑定
  - [ ] R2 绑定
- [ ] 4.4.2 设置环境变量
  - [ ] `wrangler secret put SESSION_SECRET`
- [ ] 4.4.3 部署 Workers
  - [ ] `wrangler deploy`
  - [ ] 记录 Workers URL
- [ ] 4.4.4 验证部署
  - [ ] 访问 Workers URL
  - [ ] 测试 API 端点

---

## T4.5 前端构建配置

**依赖**: 无  
**预计时间**: 0.5 小时

- [ ] 4.5.1 配置构建命令
  - [ ] `package.json` 中 `build` 脚本
  - [ ] `vite build`
- [ ] 4.5.2 配置输出目录
  - [ ] `dist/` 目录
- [ ] 4.5.3 测试本地构建
  - [ ] `npm run build`
  - [ ] 检查 `dist/` 内容

---

## T4.6 Cloudflare Pages 部署

**依赖**: T4.5  
**预计时间**: 1 小时

- [ ] 4.6.1 连接 GitHub 仓库
  - [ ] 登录 Cloudflare Dashboard
  - [ ] Pages > Create a project
  - [ ] 连接 GitHub repo
- [ ] 4.6.2 配置构建设置
  - [ ] Production branch: main
  - [ ] Build command: `npm run build`
  - [ ] Build output directory: `dist`
  - [ ] Node.js version: 18+
- [ ] 4.6.3 配置环境变量
  - [ ] `VITE_API_URL`: Workers URL
- [ ] 4.6.4 触发部署
  - [ ] Push 到 main 分支
  - [ ] 等待构建完成
  - [ ] 记录 Pages URL

---

## T4.7 环境变量配置

**依赖**: T4.6  
**预计时间**: 0.5 小时

- [ ] 4.7.1 前端环境变量
  - [ ] `.env.production` 文件
  - [ ] `VITE_API_URL=<workers-url>`
- [ ] 4.7.2 Workers 环境变量
  - [ ] SESSION_SECRET（通过 wrangler secret）
  - [ ] 其他必要变量

---

## T4.8 SPA 路由配置

**依赖**: T4.6  
**预计时间**: 0.5 小时

- [ ] 4.8.1 配置 _redirects 文件
  - [ ] 创建 `public/_redirects`
  - [ ] 内容：`/* /index.html 200`
- [ ] 4.8.2 或配置 Pages Rules
  - [ ] Dashboard 中设置
- [ ] 4.8.3 验证路由
  - [ ] 访问 `/login` 直接加载页面
  - [ ] 刷新页面不 404

---

## T4.9 CORS 配置

**依赖**: T4.4  
**预计时间**: 0.5 小时

- [ ] 4.9.1 Workers 中添加 CORS 头
  - [ ] Access-Control-Allow-Origin
  - [ ] Access-Control-Allow-Methods
  - [ ] Access-Control-Allow-Headers
- [ ] 4.9.2 处理 OPTIONS 预检请求
  - [ ] 返回 204
- [ ] 4.9.3 验证 CORS
  - [ ] 前端能正常调用 API
  - [ ] 无 CORS 错误

---

## T4.10 自定义域名（可选）

**依赖**: T4.6  
**预计时间**: 1 小时

- [ ] 4.10.1 Pages 自定义域名
  - [ ] 添加自定义域名
  - [ ] 配置 DNS CNAME
  - [ ] 等待 SSL 证书
- [ ] 4.10.2 Workers 自定义域名
  - [ ] 添加自定义域名
  - [ ] 配置 DNS
  - [ ] 等待 SSL 证书
- [ ] 4.10.3 更新环境变量
  - [ ] 更新 VITE_API_URL
  - [ ] 更新 CORS 配置

---

## T4.11 数据迁移（如需要）

**依赖**: T4.2  
**预计时间**: 1 小时

- [ ] 4.11.1 编写导出脚本
  - [ ] 从旧 SQLite 导出数据
  - [ ] 转换格式（deviceId → userId 等）
- [ ] 4.11.2 编写导入脚本
  - [ ] 连接 D1
  - [ ] 批量插入数据
- [ ] 4.11.3 验证数据
  - [ ] 检查记录数量
  - [ ] 检查关联关系

---

## T4.12 性能优化

**依赖**: T4.6  
**预计时间**: 1 小时

- [ ] 4.12.1 React Query 缓存配置
  - [ ] 设置 staleTime
  - [ ] 设置 cacheTime
- [ ] 4.12.2 代码分割
  - [ ] React.lazy 路由
  - [ ] 动态导入
- [ ] 4.12.3 资源优化
  - [ ] 图片压缩
  - [ ] 文件 CDN（R2 已提供）

---

## T4.13 监控配置

**依赖**: T4.4, T4.6  
**预计时间**: 0.5 小时

- [ ] 4.13.1 Cloudflare Analytics
  - [ ] 启用 Pages Analytics
  - [ ] 启用 Workers Analytics
- [ ] 4.13.2 错误监控（可选）
  - [ ] 注册 Sentry
  - [ ] 配置 DSN
  - [ ] 添加到前端

---

## T4.14 上线检查

**依赖**: 所有前置任务  
**预计时间**: 1 小时

- [ ] 4.14.1 认证流程
  - [ ] 注册新用户
  - [ ] 登录
  - [ ] 登出
  - [ ] Token 过期处理
- [ ] 4.14.2 工作空间流程
  - [ ] 创建工作空间
  - [ ] 生成邀请码
  - [ ] 加入工作空间
  - [ ] 查看成员列表
- [ ] 4.14.3 作业流程
  - [ ] 创建作业
  - [ ] 编辑作业
  - [ ] 归档作业
  - [ ] 删除作业
- [ ] 4.14.4 任务流程
  - [ ] 创建任务
  - [ ] 修改状态
  - [ ] 拖拽排序
  - [ ] 分配负责人
  - [ ] 删除任务
- [ ] 4.14.5 评论流程
  - [ ] 添加评论
  - [ ] 查看评论
- [ ] 4.14.6 文件流程
  - [ ] 上传文件
  - [ ] 下载文件
  - [ ] 删除文件
- [ ] 4.14.7 多用户测试
  - [ ] 两个浏览器同时操作
  - [ ] 验证数据同步

---

## T4.15 后续优化（可选）

**依赖**: T4.14  
**预计时间**: 视情况

- [ ] 4.15.1 WebSocket 实时更新
  - [ ] 推送任务状态变更
  - [ ] 推送新评论
- [ ] 4.15.2 邮件通知
  - [ ] 任务分配通知
  - [ ] 截止日期提醒
- [ ] 4.15.3 PWA 支持
  - [ ] Service Worker
  - [ ] 离线缓存
- [ ] 4.15.4 暗色模式
  - [ ] 主题切换
  - [ ] 持久化偏好

---

## 时间汇总

| 任务 | 预计时间 |
|---|---|
| T4.1 Cloudflare 账号配置 | 0.5h |
| T4.2 D1 数据库配置 | 0.5h |
| T4.3 R2 存储桶配置 | 0.5h |
| T4.4 Workers 部署 | 1h |
| T4.5 前端构建配置 | 0.5h |
| T4.6 Cloudflare Pages 部署 | 1h |
| T4.7 环境变量配置 | 0.5h |
| T4.8 SPA 路由配置 | 0.5h |
| T4.9 CORS 配置 | 0.5h |
| T4.10 自定义域名（可选） | 1h |
| T4.11 数据迁移（如需要） | 1h |
| T4.12 性能优化 | 1h |
| T4.13 监控配置 | 0.5h |
| T4.14 上线检查 | 1h |
| **总计** | **9.5h** |
