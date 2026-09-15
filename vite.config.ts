import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  // 必须用绝对路径 base：SPA 的深层链接（如 /workspace/:id/board/:aid）会由
  // 静态托管的回退规则返回 index.html，此时 HTML 的相对地址 `./assets/...`
  // 会被解析到 /workspace/assets/...，导致资源 404 / MIME 不匹配而白屏。
  // 原先的 `base: './'` 是为已经不存在的 file:// 加载方式准备的。
  base: '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // 固定到 IPv4 回环并禁止自动换端口：
    // 换端口会让 Worker 的 CORS 白名单和 e2e 脚本失效，而 IPv4/IPv6 的
    // localhost 解析差异也会让代理时通时不通。
    host: '127.0.0.1',
    port: 5175,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
})
