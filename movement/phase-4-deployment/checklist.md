# Phase 4: 部署与优化 - 验证清单

**状态：⚠️ 部分完成**

已完成的是**代码侧与本地全链路**：构建产物、SPA 回退、可配置 CORS、缓存策略、以及本地 Worker(D1+R2) + 前端的真实端到端验证。

**未完成的是需要 Cloudflare 账号操作的部分**（创建远端 D1/R2、`wrangler deploy`、Pages 项目、自定义域名、监控）。
这些步骤需要账号登录与资源命名决策，无法在无人值守环境下代做，已在下方明确标注并给出命令。

---

## T4.1 Cloudflare 账号配置

### 4.1.1 账号
- [ ] Cloudflare 账号已注册并登录 — **未执行**（需要账号凭据）

### 4.1.2 Wrangler CLI
- [x] Wrangler 已安装（`worker/node_modules/wrangler`，v4.90.1）
- [ ] `wrangler whoami` 显示账号信息 — **未执行**（需要登录）

---

## T4.2 D1 数据库配置

### 4.2.1 数据库创建
- [ ] 远端 D1 已创建 — **未执行**：`npx wrangler d1 create assignment-board-db`
- [x] `wrangler.toml` 中 `database_id` 字段存在（当前为 `placeholder-will-be-replaced-after-creation`）

### 4.2.2 配置文件
- [x] `[[d1_databases]]` 绑定正确（binding `DB`）
- [x] `migrations_dir = "drizzle/migrations"` 已配置

### 4.2.3 迁移执行
- [x] 迁移文件存在（`0000_good_scalphunter.sql`，19 条语句）
- [x] **本地**执行成功：`npm run worker:migrate:local`（19 commands executed successfully）
- [ ] 远端执行 — **未执行**：`npm --prefix worker run db:migrate:remote`
- [x] 表结构正确性已由 169 项集成测试间接验证（每个测试文件都会重放迁移）

---

## T4.3 R2 存储桶配置

### 4.3.1 Bucket 创建
- [ ] 远端 R2 bucket 已创建 — **未执行**：`npx wrangler r2 bucket create assignment-board-files`
- [x] **本地** R2 可用，文件上传/下载已由测试覆盖（含中文文件名与字节级往返）

### 4.3.2 配置文件
- [x] `[[r2_buckets]]` 绑定正确（binding `FILES`）

---

## T4.4 Workers 部署

### 4.4.1 配置文件
- [x] `wrangler.toml` 完整正确（main / compatibility_date / compatibility_flags）
- [x] 所有绑定配置存在（D1 / R2 / vars）
- [x] `[vars] CORS_ORIGINS` 可配置，避免硬编码域名

### 4.4.2 环境变量
- [x] CORS 白名单通过 `CORS_ORIGINS` 配置，默认含本地开发地址
- [ ] 生产域名写入 `CORS_ORIGINS` — **未执行**（依赖 Pages 域名确定）

### 4.4.3 部署
- [x] 本地 `wrangler dev` 启动成功，绑定识别正常（D1 / R2 / vars 均显示为 local）
- [ ] `wrangler deploy` — **未执行**（需要账号）

### 4.4.4 API 验证
- [x] `/api/health` 返回 `{"status":"ok"}`
- [x] `/api/auth/register` / `/api/auth/login` 实测可访问且返回 JSON
- [x] 未知路由返回 404 JSON（而非 401）
- [x] 未捕获异常返回 500 JSON

---

## T4.5 前端构建配置

### 4.5.1 构建脚本
- [x] `npm run build` 执行成功（tsc + vite build）
- [x] 构建无 TypeScript 错误

### 4.5.2 输出目录
- [x] `dist/` 生成，含 `index.html`
- [x] 含 JS/CSS（`index-*.js` 441 KB → gzip 136 KB；`index-*.css` 26 KB → gzip 5.6 KB）
- [x] 含 `favicon.svg`
- [x] 含 `_redirects`（SPA 回退）

---

## T4.6 Cloudflare Pages 部署

### 4.6.1 项目创建
- [ ] Pages 项目已创建并连接仓库 — **未执行**

### 4.6.2 构建配置
- [x] 构建命令与输出目录已确定并在 README 记录（`npm run build` → `dist`）
- [ ] Pages 侧配置 — **未执行**

### 4.6.3 环境变量
- [x] 已确定需设置 `VITE_API_URL` = Worker 地址（README 记录）
- [ ] Pages 侧写入 — **未执行**

### 4.6.4 部署状态
- [ ] — **未执行**

---

## T4.7 环境变量配置

### 4.7.1 前端
- [x] `.env.example` 存在并说明各变量用途
- [x] `vite.config.ts` 默认代理 `/api` 到 `127.0.0.1:8787`（无 `.env` 时也可开发）
- [ ] `.env.production` — **未创建**（Pages 侧通过环境变量注入更合适）

### 4.7.2 Workers
- [x] `[vars]` 区块存在（`CORS_ORIGINS`）
- [ ] 生产值的写入 — **未执行**

---

## T4.8 SPA 路由配置

### 4.8.1 `_redirects` 文件
- [x] `public/_redirects` 存在，内容为 `/*    /index.html   200`
- [x] 构建后出现在 `dist/_redirects`（已验证）

### 4.8.2 路由测试
- [x] 前端路由直接访问可正常工作（React Router 客户端路由，E2E 中直接 goto 各嵌套路径并成功渲染）
- [x] **静态托管深层链接已实测**：`e2e/static-host.mjs` 用实现了 `_redirects` 行为的本地服务器
      复现 Pages 的运行方式，直接从 `/workspace/:id`、`/workspace/:id/members`、
      `/workspace/:id/board/:aid`、`/register` 进入并校验渲染成功、无失败资源请求（9 项断言）
- [x] 修正了一处会导致生产白屏的缺陷：`vite.config.ts` 的 `base` 由 `'./'` 改为 `'/'`。
      相对 base 下深层链接返回的 index.html 会把 `./assets/...` 解析到 `/workspace/assets/...`，
      导致资源 404 / MIME 不匹配。已通过「故意改回 `'./'` → 测试失败」验证该测试确实能捕获此问题
- [ ] Pages 上的回退实测 — **未执行**（需要 Pages 环境；本地已用等价行为验证）

---

## T4.9 CORS 配置

### 4.9.1 Workers CORS
- [x] CORS 中间件已配置
- [x] `OPTIONS` 预检由 Hono `cors()` 处理
- [x] 白名单从 `CORS_ORIGINS` 读取（逗号分隔），支持按环境覆盖
- [x] `exposeHeaders: Content-Disposition`（前端下载需读取文件名）
- [x] 白名单不匹配时回落到第一个允许来源，避免反射任意 Origin

### 4.9.2 前端调用
- [x] 前端跨源调用 API 正常（E2E 全程通过浏览器直连 `127.0.0.1:8787`，无 CORS 错误）

---

## T4.10 自定义域名

- [ ] 4.10.1 / 4.10.2 / 4.10.3 全部 **未执行**（可选步骤，需要域名与账号）

---

## T4.11 数据迁移（旧 .db → D1）

- [ ] 导出脚本 **未编写**
- [ ] 导入脚本 **未编写**
- [ ] 验证 **未执行**

> 说明：旧 Electron 版数据模型与当前 schema 差异较大（成员基于 deviceId、任务无 workspace 归属、
> 评论挂 member 而非 user）。迁移需要先确定「旧 deviceId 如何映射到新 user 账号」等业务规则，
> 因此不适合在没有明确规则的情况下臆造脚本。

---

## T4.12 性能优化

### 4.12.1 React Query
- [x] 全局 `staleTime: 10_000`、`retry: 1`、`refetchOnWindowFocus: true`
- [x] mutation 不重试（`retry: 0`）
- [x] `useCurrentUser` 单独设置 `staleTime: 30_000` 且 `retry: false`
- [x] 通过统一的 `queryKeys` 精确失效，避免整树刷新

### 4.12.2 代码分割
- [x] **已实现路由级懒加载**：`src/App.tsx` 使用 `React.lazy` + `Suspense`，登录/注册留在首包，业务页面按需加载
- [x] 实测主包由 441 KB（gzip 136 KB）降至 **274 KB（gzip 87.5 KB）**，页面 chunk 单独按需拉取：

  | chunk | 原始 | gzip |
  |---|---|---|
  | `index`（首包：React + router + 登录/注册 + 应用外壳） | 274.3 KB | 87.5 KB |
  | `task-detail-dialog` | 41.1 KB | 13.1 KB |
  | `dialog` | 36.5 KB | 12.3 KB |
  | `workspace-page` | 34.7 KB | 10.7 KB |
  | `api`（react-query） | 32.3 KB | 12.5 KB |
  | `board-page` / `assignment-page` / `home-page` / `members-page` | 4.8–7.5 KB | 2.0–2.9 KB |

### 4.12.3 资源优化
- [x] CSS 产物体积小（gzip 5.6 KB）
- [x] 文件通过 R2 + 带鉴权的下载接口提供，不经 Worker 内存中转
- [ ] 图片压缩 / CDN — 当前无图片资源，**不适用**

---

## T4.13 监控配置

- [x] Worker 侧使用 Hono `logger()` 中间件输出请求日志
- [x] 未捕获异常统一在 `app.onError` 中记录（`console.error`）
- [ ] Cloudflare Analytics — **未启用**（需要账号）
- [ ] Sentry — **未接入**（可选，需要 DSN）

---

## T4.14 上线检查（本地等价验证）

以下均已在本地全链路（真实浏览器 + 真实 workerd + 真实 D1/R2）验证通过，见 `e2e/run.mjs`：

- [x] 4.14.1 认证流程：注册 / 登录 / 登出 / 无效 token 跳转登录
- [x] 4.14.2 工作空间流程：创建 / 邀请码显示与复制 / 加入 / 成员列表
- [x] 4.14.3 作业流程：创建 / 编辑 / 归档 / 取消归档 / 删除（级联）
- [x] 4.14.4 任务流程：创建 / 改状态 / 拖拽跨列 / 分配负责人 / 删除
- [x] 4.14.5 评论流程：添加后刷新仍存在
- [x] 4.14.6 文件流程：上传 / 下载（内容一致）/ 删除
- [x] 4.14.7 多用户：两个独立浏览器上下文；A 建任务 → B 可见并改状态 → A 刷新看到更新；B 评论 → A 可见
- [x] 4.14.8 **静态托管**：深层链接直接访问不白屏、无失败资源请求、`_redirects` 内容正确（`e2e/static-host.mjs`）
- [x] 4.14.9 **桌面外壳（Electron）**：`app://` 协议加载渲染层、运行时注入 API 地址生效、
      Worker 接受 `app://bundle` 这个 Origin、注册/建空间/建作业/建任务全流程、
      深层链接刷新后会话与数据保持、渲染进程零 console error（`e2e/desktop.mjs`，13 项）

> 与「生产环境」的差别仅在于资源位置（本地 miniflare vs Cloudflare 边缘）与域名，
> 应用代码路径完全一致。剩余风险主要集中在远端配置（CORS 白名单、绑定的 database_id）。

---

## T4.15 后续优化（未实现）

### 4.15.1 WebSocket 实时推送
- [ ] **未实现**。当前多用户同步依赖 `refetchOnWindowFocus` + query 失效，
      同一标签页内不会收到其他用户改动的实时推送。
      Durable Objects 是实现该功能最自然的路径，属于独立工作项。

### 4.15.2 邮件通知
- [ ] **未实现**（需要邮件服务商与域名配置）

### 4.15.3 PWA
- [ ] **未实现**（无 Service Worker / manifest）

### 4.15.4 暗色模式
- [ ] **未实现**。CSS 变量已是 shadcn/ui 的语义化命名（`bg-background` 等），
      切换主题只需补充 `.dark` 变量与一个切换按钮，属于低工作量增量项。

---

## 完成标准

- [x] 所有功能在**本地全链路**正常工作（169 + 44 + 9 + 39 + 13 = 274 项自动化测试全绿，`npm run test:all` 一条命令跑完）
- [x] 无 CORS 错误（浏览器直连 Worker 验证通过）
- [x] 无 404 错误（含 SPA 回退文件与 favicon 均已就位）
- [x] 性能可接受（首屏 gzip ~85 KB，页面级懒加载）
- [ ] 生产环境部署 — **待账号操作**
- [ ] 监控已配置 — **待账号操作**
- [ ] 数据已迁移 — **待业务规则确认**（见 T4.11）
