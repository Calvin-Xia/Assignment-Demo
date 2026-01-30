## 项目初始化计划

### Step 1: 创建基础项目结构
1. 初始化 npm 项目
2. 安装核心依赖: Electron, React, Vite, TypeScript
3. 安装数据库相关: better-sqlite3, drizzle-orm, drizzle-kit
4. 安装 UI 相关: Tailwind CSS, shadcn/ui 组件
5. 安装打包工具: electron-builder
6. 安装开发工具: concurrently, wait-on, @types/*

### Step 2: 配置 Vite 多进程构建
- vite.main.config.ts - 主进程配置
- vite.preload.config.ts - preload 脚本配置  
- vite.renderer.config.ts - 渲染进程配置

### Step 3: 配置 Tailwind + shadcn/ui
- 初始化 Tailwind CSS
- 初始化 shadcn/ui
- 配置主题和组件

### Step 4: 配置 Drizzle ORM
- drizzle.config.ts 配置
- 创建数据库 schema 定义
- 实现数据库连接管理

### Step 5: 实现核心功能
- Main 进程: 窗口管理 + IPC 处理器
- Preload 脚本: 暴露 window.api
- 数据库层: Workspace/Assignment/Task/Member 操作
- Renderer: Workspace 选择页 + 看板页

### Step 6: 配置打包
- electron-builder.json NSIS 配置
- 应用图标和资源
- Windows 安装包构建

请确认此计划后，我将开始执行项目初始化。