/**
 * 静态托管（Cloudflare Pages 等价）回归测试。
 *
 * 守护的缺陷类型：`base: './'` 会让产物里的资源引用变成相对路径，
 * 于是深层链接（/workspace/:id/board/:aid）经 SPA 回退返回 index.html 后，
 * 浏览器会把 `./assets/...` 解析到 `/workspace/assets/...` → 404 或 MIME 不匹配 → 白屏。
 * 这个问题只在「静态托管 + 深层链接」下暴露，vite dev server 掩盖了它。
 *
 * 这里用一个实现了 `_redirects`（`/* /index.html 200`）行为的静态服务器复现
 * Pages 的运行方式，然后直接从深层链接进入并校验资源与渲染结果。
 *
 * 用法：node e2e/static-host.mjs
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { join, extname, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { chromium } from 'playwright'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = join(root, 'dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

let passed = 0
let failed = 0
const failures = []

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1
    console.log(`  \u2713 ${name}`)
  } else {
    failed += 1
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.log(`  \u2717 ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/** 模拟 Cloudflare Pages：命中真实文件就返回，否则回退 index.html（状态 200） */
function createStaticServer() {
  return createServer(async (req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
    const candidate = join(distDir, normalize(urlPath))

    if (candidate.startsWith(distDir)) {
      try {
        const info = await stat(candidate)
        if (info.isFile()) {
          res.writeHead(200, { 'Content-Type': MIME[extname(candidate)] ?? 'application/octet-stream' })
          createReadStream(candidate).pipe(res)
          return
        }
      } catch {
        // 落到 SPA 回退
      }
    }

    res.writeHead(200, { 'Content-Type': MIME['.html'] })
    res.end(await readFile(join(distDir, 'index.html')))
  })
}

async function main() {
  const server = createStaticServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  console.log(`静态托管 E2E：${baseUrl}（模拟 Cloudflare Pages + _redirects）`)

  const browser = await chromium.launch({ headless: process.env.E2E_HEADED !== '1' })

  try {
    const context = await browser.newContext()
    const page = await context.newPage()

    const consoleErrors = []
    const failedRequests = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('requestfailed', (request) => failedRequests.push(request.url()))
    page.on('response', (response) => {
      if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`)
    })

    // -----------------------------------------------------------------
    console.log('\n=== 1. 根路径 ===')
    // -----------------------------------------------------------------
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: '登录' }).waitFor()
    check('根路径正常渲染并重定向到登录页', true)

    // -----------------------------------------------------------------
    console.log('\n=== 2. 深层链接直接访问（不经过根路径） ===')
    // -----------------------------------------------------------------
    // 这是关键场景：用户直接打开/刷新一个前端路由地址
    // 受保护路由未登录会落到登录页；/register 是公开路由
    const deepPaths = [
      { path: '/workspace/00000000-0000-4000-8000-000000000000', heading: '登录' },
      { path: '/workspace/00000000-0000-4000-8000-000000000000/members', heading: '登录' },
      {
        path: '/workspace/00000000-0000-4000-8000-000000000000/board/11111111-1111-4111-8111-111111111111',
        heading: '登录',
      },
      { path: '/register', heading: '注册' },
    ]

    for (const { path: deepPath, heading } of deepPaths) {
      const before = consoleErrors.length
      await page.goto(`${baseUrl}${deepPath}`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: heading }).waitFor()

      const newErrors = consoleErrors.slice(before)
      const moduleErrors = newErrors.filter((text) =>
        /module script|MIME type|Failed to fetch dynamically/i.test(text),
      )

      check(
        `${deepPath} 直接访问能渲染（资源未走相对路径）`,
        moduleErrors.length === 0,
        moduleErrors[0] ?? '',
      )
    }

    // 允许「无效 workspace id → 展示错误提示」这类业务错误，但不允许资源加载失败
    check('无失败的静态资源请求', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '))

    // -----------------------------------------------------------------
    console.log('\n=== 3. 产物资源引用必须是绝对路径 ===')
    // -----------------------------------------------------------------
    const html = await (await fetch(`${baseUrl}/workspace/xyz`)).text()
    check(
      'index.html 使用绝对资源路径（/assets/...）',
      /src="\/assets\//.test(html) && !/src="\.\/assets\//.test(html),
      (html.match(/src="[^"]*"/) ?? ['(未找到 script)'])[0],
    )
    check('favicon 引用为绝对路径', /href="\/favicon\.svg"/.test(html))

    // -----------------------------------------------------------------
    console.log('\n=== 4. SPA 回退文件存在（Pages 需要） ===')
    // -----------------------------------------------------------------
    const redirects = await readFile(join(distDir, '_redirects'), 'utf8').catch(() => '')
    check('dist/_redirects 内容正确', /\/\*\s+\/index\.html\s+200/.test(redirects), redirects.trim())

    await context.close()
  } catch (error) {
    failed += 1
    failures.push(`执行中断: ${error.message}`)
    console.error('\n执行中断:', error)
  } finally {
    await browser.close()
    await new Promise((resolve) => server.close(resolve))
  }

  console.log(`\n${'='.repeat(60)}`)
  console.log(`通过: ${passed}    失败: ${failed}`)
  if (failures.length > 0) {
    console.log('\n失败项:')
    for (const failure of failures) console.log(`  - ${failure}`)
  }
  console.log('='.repeat(60))

  process.exit(failed === 0 ? 0 : 1)
}

main()
