# Assignment Board - Web 化重构计划

## 背景

将原有的 Electron 桌面应用重构为基于 Cloudflare 全家桶的 Web 应用，支持多用户协作。

## 技术栈

| 层级 | 技术 |
|---|---|
| 前端 | React 18 + Vite + TypeScript + Tailwind + shadcn/ui |
| 后端 | Cloudflare Workers (API, Hono) |
| 数据库 | Cloudflare D1 (SQLite) + Drizzle ORM |
| 文件存储 | Cloudflare R2 |
| 托管 | Cloudflare Pages |

## 核心需求

- 用户名 + 密码认证
- 邀请码加入工作空间
- 多工作空间支持
- Session 软删除（登出逻辑删除）

> **实现说明**：原计划写的是「SHA-256 hash」。实际实现使用 **PBKDF2-SHA256**（100,000 次迭代 + 每用户随机盐），
> 并配合常量时间比较。纯 SHA-256 不适合密码存储，这里按更安全的方案落地。

## 阶段状态

状态以**代码 + 自动化测试的实际验证**为准，每个阶段清单里都写明了验证方式。

| 阶段 | 内容 | 状态 | 验证 |
|---|---|---|---|
| Phase 1 | 认证系统（注册/登录/登出/会话） | ✅ 完成 | 24 项 API 测试 + E2E 认证流程 |
| Phase 2 | 工作空间（创建/邀请/加入/成员） | ✅ 完成 | 28 项 API 测试 + E2E 双用户加入 |
| Phase 3 | 功能迁移（作业/任务/评论/文件） | ✅ 完成 | 90 项 API 测试 + E2E 全流程 |
| Phase 4 | 部署与优化 | ⚠️ 部分完成 | 本地全链路已跑通；云端部署需账号操作 |

### 测试规模

| 层 | 文件 | 用例数 | 命令 |
|---|---|---|---|
| Worker API | `worker/test/*.test.ts` | 169（8 个文件） | `npm run test:worker` |
| 前端单元 | `src/lib/*.test.ts` | 44 | `npm run test:web` |
| 静态托管 | `e2e/static-host.mjs` | 9 | `npm run test:static` |
| Web 端到端 | `e2e/run.mjs` | 39 | `npm run test:e2e:full` |
| 桌面端到端 | `e2e/desktop.mjs` | 13 | `npm run test:desktop:full` |

合计 **274 项**。

一次性跑完：`npm run test:all`（自包含：会先重放 D1 迁移、启动 Worker + 前端，跑完后清理进程）

> 端到端测试需要 Worker 与前端都在运行。`test:e2e:full` 会自动管理这两个服务；
> 若想手动观察界面，先 `npm run dev`，再另开终端执行 `npm run test:e2e`。

## 详细计划

- [Phase 1: 认证系统](./01-phase1-auth.md)
- [Phase 2: 工作空间](./02-phase2-workspace.md)
- [Phase 3: 功能迁移](./03-phase3-migration.md)
- [Phase 4: 部署](./04-phase4-deployment.md)
- 各阶段验收清单：`phase-*/checklist.md`

## 与原计划的偏差

除了「SHA-256 → PBKDF2」之外，实现中还有几处有意为之的调整：

1. **不依赖数据库外键级联**。D1 不保证 `ON DELETE CASCADE` 生效，因此删除作业/任务时在路由层显式删除子记录（已由测试覆盖）。
2. **文件的 `file_key` 不返回给客户端**。客户端只拿 `downloadUrl`，下载走带鉴权的接口，避免 R2 内部路径外泄。
3. **拖拽排序用「相邻中点」而非整体重排**。`order` 为 REAL，插入时取相邻两项中点，避免每次拖拽重写整列（连续插入的收敛性有单元测试覆盖）。
4. **认证中间件按路由挂载，而非 `use('*')`**。后者会让任意未知 `/api/*` 路径返回 401 而不是 404。
5. **CORS 白名单可配置**（`CORS_ORIGINS`），而非硬编码 Pages 域名。
6. **构建 `base` 从 `'./'` 改为 `'/'`**。相对 base 会让深层链接（SPA 回退返回 index.html 后）把
   `./assets/...` 解析到 `/workspace/assets/...`，在静态托管上直接白屏——原值是给已废弃的 `file://`
   加载方式准备的。此问题由 `npm run test:static` 守护。
7. **桌面外壳改走自定义 `app://` 协议**，而非 `file://`（后者无法加载 ES module）。
