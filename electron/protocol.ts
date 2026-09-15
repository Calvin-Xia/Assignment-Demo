import { protocol, net } from 'electron'
import * as path from 'path'
import { pathToFileURL } from 'url'

/**
 * 渲染层产物通过自定义 `app://` 协议提供，而不是 `file://`。
 *
 * 原因：Vite 产出的入口是 `<script type="module" crossorigin>`，而 Chromium 会
 * 以 CORS 为由拒绝从 `file://`（origin 为 null）加载 ES module，页面会白屏。
 * 注册一个 standard scheme 后页面有了真正的 origin，模块、动态 import（路由懒加载）
 * 都能正常工作，同时保持 webSecurity 开启。
 */
export const APP_SCHEME = 'app'
export const APP_ORIGIN = `${APP_SCHEME}://bundle`

/** 必须在 app ready 之前调用 */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
      },
    },
  ])
}

/**
 * 把 `app://bundle/<path>` 映射到 dist 目录下的文件。
 * 会拒绝越出 dist 根目录的路径（防目录穿越）。
 */
export function registerAppProtocol(distDir: string): void {
  const root = path.resolve(distDir)
  const indexHtml = path.join(root, 'index.html')

  const readFile = (filePath: string) => net.fetch(pathToFileURL(filePath).toString())

  protocol.handle(APP_SCHEME, async (request) => {
    const url = new URL(request.url)

    let pathname = decodeURIComponent(url.pathname)
    if (pathname === '/' || pathname === '') pathname = '/index.html'

    const resolved = path.resolve(root, `.${pathname}`)
    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
      return new Response('Forbidden', { status: 403 })
    }

    // SPA 回退：真实存在的静态文件（JS/CSS/favicon）照常返回；
    // 其余路径（/workspace/:id/board/:aid 等前端路由）交给 index.html，
    // 由 React Router 处理。注意 net.fetch 对不存在的文件返回 404 Response
    // 而不是抛错，所以必须检查响应状态，否则深层链接刷新后会白屏。
    try {
      const response = await readFile(resolved)
      if (response.ok) return response
    } catch {
      // 落到下面的 index.html 回退
    }

    return readFile(indexHtml)
  })
}
