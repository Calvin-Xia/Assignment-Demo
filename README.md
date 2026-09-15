# Assignment Board

小组作业协作看板 —— 多用户 Web 应用，支持小组内共享作业、看板式任务协作、评论与文件附件。

## 技术栈

| 层级 | 技术 |
|---|---|
| 前端 | React 18 + Vite + TypeScript + Tailwind CSS + shadcn/ui |
| 数据请求 | TanStack Query（含乐观更新） |
| 后端 | Cloudflare Workers + Hono |
| 数据库 | Cloudflare D1 (SQLite) + Drizzle ORM |
| 文件存储 | Cloudflare R2 |
| 部署目标 | Cloudflare Pages（前端）+ Workers（API） |

## 功能

- **账号**：注册 / 登录 / 登出，基于 PBKDF2-SHA256 的密码哈希，Bearer token 会话（7 天有效期，支持多设备）
- **工作空间**：创建、6 位邀请码加入、成员列表、邀请码重置、成员移除、删除工作空间（管理员）
- **作业**：创建 / 编辑 / 归档 / 取消归档 / 删除，按归档状态筛选，进度统计
- **任务**：看板四列（待办 / 进行中 / 审核中 / 已完成），拖拽跨列与列内排序（乐观更新 + 失败回滚）
- **任务详情**：编辑标题 / 描述 / 状态 / 负责人 / 截止日期
- **评论**：任务下评论，作者可删除，管理员可管理
- **资源**：外链资源 + 文件上传（R2 存储，25 MB 上限，带鉴权的下载）

## 快速开始

### 1. 安装依赖

```bash
npm install
npm --prefix worker install
```

### 2. 初始化本地数据库

```bash
npm run worker:migrate:local
```

### 3. 启动开发环境

```bash
npm run dev          # 同时启动 Worker (8787) 与前端 (5175)
```

打开 http://127.0.0.1:5175 。

> 前端通过 `VITE_API_URL` 直连 Worker。默认值见 `.env`（`http://localhost:8787`）；
> Worker 的 CORS 白名单由 `wrangler.toml` 中的 `CORS_ORIGINS` 控制。

## 测试

| 命令 | 内容 |
|---|---|
| `npm run test:all` | **推荐**：一条命令跑完全部验证（类型检查 → 单元/API → 构建 → 静态托管 → Web E2E → 桌面 E2E） |
| `npm run typecheck` | 前端 + Worker 的 TypeScript 类型检查 |
| `npm run test:web` | 前端单元测试（Vitest + jsdom，44 项） |
| `npm run test:worker` | Worker API 集成测试（Vitest + workerd 真实运行时 + 本地 D1/R2，169 项） |
| `npm run test:static` | 静态托管回归（模拟 Cloudflare Pages + `_redirects`，9 项） |
| `npm run test:e2e:all` | Web 双用户流程（39 项）+ 桌面外壳（13 项），共用一对服务进程 |
| `npm run test:e2e:full` | 自包含启动服务并跑 Web 端到端测试 |
| `npm run test:desktop:full` | 自包含启动服务并跑桌面外壳测试 |
| `npm run test:e2e` / `test:desktop` | 仅跑测试本身（需服务已在运行 / 产物已构建） |

共 **274 项**自动化检查。`test:all` 是自包含的，不需要事先启动任何服务。

```bash
npm run test:all                    # 无头模式
E2E_HEADED=1 npm run test:e2e:all   # 打开浏览器观察操作过程
```

如果想手动查看界面，先 `npm run dev`，再另开终端跑 `npm run test:e2e`。

### 为什么单独测「静态托管」

`vite build` 出的入口是 `<script type="module">`，而 SPA 的深层链接（如
`/workspace/:id/board/:aid`）在静态托管上要靠回退规则返回 `index.html`。
此时如果产物里的资源引用是**相对路径**（`./assets/...`），浏览器会把它解析到
`/workspace/assets/...`，导致 404 / MIME 不匹配而白屏。

`npm run test:static` 用一个实现了 `_redirects` 行为的本地服务器复现 Pages 的运行方式，
直接从深层链接进入并校验渲染结果与资源路径——这个问题在 vite dev server 下不会暴露。

### 测试覆盖范围

- **Worker（169 项）**：注册/登录/登出的全部校验分支、会话失效与多设备登录、工作空间权限（非成员 403 / 不存在 404 / 重复加入 409）、作业 CRUD 与级联删除、任务 CRUD/状态流转/拖拽排序的中点算法、评论权限、文件上传下载的字节级往返、密码哈希与邀请码等纯函数
- **前端（40 项）**：拖拽排序 order 计算的边界（空列/首/尾/中点/连续插入不碰撞）、API 客户端的鉴权头与 401/5xx 处理差异、时间格式化与工具函数
- **端到端（39 项）**：注册 → 建工作空间 → 邀请码 → 第二用户加入 → 建作业/任务 → 拖拽并刷新验证持久化 → 编辑/评论/上传下载文件 → 跨用户可见性 → 归档/取消归档/删除 → 会话失效跳转 → 登出与多设备会话隔离

## 项目结构

```
├── worker/                  # Cloudflare Workers API
│   ├── src/
│   │   ├── index.ts         # 应用入口、CORS、错误处理
│   │   ├── routes/          # auth / workspaces / assignments / tasks / comments / resources
│   │   ├── lib/             # 鉴权链、校验、邀请码、密码哈希
│   │   ├── middleware/      # Bearer token 认证中间件
│   │   └── db/              # Drizzle schema
│   ├── drizzle/migrations/  # D1 迁移
│   └── test/                # API 集成测试
├── src/                     # React 前端
│   ├── pages/               # 页面路由组件
│   ├── components/          # 任务详情弹窗、应用外壳、UI 基础组件
│   ├── hooks/               # 数据请求 hooks
│   ├── lib/                 # API 客户端、query keys、排序算法、工具函数
│   └── types/               # 与 API 响应对应的类型
├── e2e/                     # Playwright 端到端测试
├── movement/                # Web 化重构计划与验收清单
└── electron/                # 【遗留】迁移前的 Electron 桌面外壳，尚未接入新 API
```

## 路由

| 路径 | 页面 |
|---|---|
| `/login`, `/register` | 登录 / 注册 |
| `/` | 工作空间列表（Dashboard） |
| `/workspace/:workspaceId` | 工作空间下的作业列表 |
| `/workspace/:workspaceId/board/:assignmentId` | 看板视图 |
| `/workspace/:workspaceId/assignment/:assignmentId` | 列表视图 |
| `/workspace/:workspaceId/members` | 成员管理 |

## API 一览

```
POST   /api/auth/register            注册（自动登录）
POST   /api/auth/login               登录
POST   /api/auth/logout              登出（软删除当前会话）
GET    /api/auth/me                  当前用户

GET    /api/workspaces               我加入的工作空间
POST   /api/workspaces               创建工作空间
POST   /api/workspaces/join          用邀请码加入
GET    /api/workspaces/:id           工作空间详情
GET    /api/workspaces/:id/members   成员列表
POST   /api/workspaces/:id/invite/regenerate  重置邀请码（管理员）
DELETE /api/workspaces/:id/members/:memberId  移除成员（管理员）
DELETE /api/workspaces/:id           删除工作空间（管理员）

GET    /api/workspaces/:wid/assignments       作业列表（?archived=0|1）
POST   /api/workspaces/:wid/assignments       创建作业
GET    /api/assignments/:id                   作业详情
PUT    /api/assignments/:id                   更新作业
DELETE /api/assignments/:id                   删除作业（级联任务/评论/资源）

GET    /api/assignments/:aid/tasks   任务列表
POST   /api/assignments/:aid/tasks   创建任务
PUT    /api/tasks/:id                更新任务
PUT    /api/tasks/:id/reorder        拖拽排序
DELETE /api/tasks/:id                删除任务

GET    /api/tasks/:tid/comments      评论列表
POST   /api/tasks/:tid/comments      添加评论
DELETE /api/comments/:id             删除评论

GET    /api/tasks/:tid/resources     资源列表
POST   /api/tasks/:tid/resources     添加外链或上传文件（multipart）
GET    /api/resources/:id/download   下载文件
DELETE /api/resources/:id            删除资源
```

## 部署

### Worker (API)

```bash
cd worker
npx wrangler d1 create assignment-board-db     # 记录返回的 database_id
# 把 database_id 填入 worker/wrangler.toml
npx wrangler r2 bucket create assignment-board-files
npm run db:migrate:remote
npm run deploy
```

部署前请把 `wrangler.toml` 中的 `CORS_ORIGINS` 改为前端实际域名（Pages 域名或自定义域名）。

### 前端 (Pages)

- Build command：`npm run build`
- Build output directory：`dist`
- 环境变量：`VITE_API_URL` = Worker 的地址

SPA 路由需要 fallback 到 `index.html`，即在 `public/_redirects` 写入：

```
/* /index.html 200
```

## 已知状态

- `electron/` 桌面外壳现在可作为 Web 应用的**瘦客户端**运行：渲染层通过 HTTP 调用 Worker API，`npm run electron:start` 构建并启动。API 地址走「环境变量 `API_BASE_URL` → electron-store 设置 → 本地默认值」的运行时解析，打包后也能切换环境而无需重新构建。
  外壳内部仍保留迁移前的本地 SQLite IPC 处理器（`ipc/*.ts`），但渲染层已不再调用它们。
- 桌面外壳通过自定义 `app://` 协议加载产物，而不是 `file://`——Chromium 会以 CORS 为由拒绝从 `file://`（origin 为 `null`）加载 ES module，页面会白屏。
- 尚未实现（见 `movement/` 的计划）：WebSocket 实时推送、邮件通知、PWA、暗色模式、旧 `.db` 数据迁移脚本。

## License

MIT
