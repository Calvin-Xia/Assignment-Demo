# Assignment Board

小组作业协作看板 - Electron 桌面应用

## 技术栈

- **前端**: React 18 + TypeScript + Tailwind CSS + shadcn/ui
- **桌面**: Electron 34
- **数据库**: SQLite (better-sqlite3) + Drizzle ORM
- **状态管理**: React Query (TanStack Query)
- **构建**: Vite

## 功能

- 创建/编辑/删除作业
- 创建/编辑/删除任务
- 任务看板 (拖拽排序)
- 成员管理
- 文件上传
- 跨窗口实时同步

## 开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建
npm run build

# 打包 Windows 安装程序
npm run dist:win
```

## 项目结构

```
├── electron/           # 主进程
│   ├── db/            # 数据库 (Drizzle ORM)
│   ├── ipc/           # IPC 处理器
│   └── preload.ts     # 预加载脚本
├── src/               # 渲染进程
│   ├── components/    # UI 组件
│   ├── hooks/         # React Hooks
│   ├── pages/         # 页面
│   └── types/         # TypeScript 类型
└── docs/              # 文档
```

## 数据库

使用 Drizzle ORM 管理 SQLite 数据库。

```bash
# 生成迁移
npm run db:generate

# 执行迁移
npm run db:migrate
```

## License

MIT
