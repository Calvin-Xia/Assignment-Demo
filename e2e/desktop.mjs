/**
 * 桌面外壳端到端测试。
 *
 * 用 Playwright 的 Electron 支持驱动真实的 Electron 应用（非浏览器模拟），验证：
 *   - app:// 协议能加载渲染层（file:// 下 ES module 会被 CORS 拦截，会白屏）
 *   - 运行时注入的 API 地址生效，且 Worker 接受 app://bundle 这个 Origin
 *   - 桌面端能完成注册 → 建工作空间 → 建作业 的完整流程
 *
 * 前置：已构建 dist/ 与 dist-electron/，且 Worker 运行在 http://127.0.0.1:8787
 * 用法：node e2e/desktop.mjs   （或 npm run test:e2e:desktop 自动起服务）
 */
import { _electron as electron } from 'playwright'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const API_URL = process.env.E2E_API_URL || 'http://127.0.0.1:8787'

const runId = Date.now().toString(36)
const PASSWORD = 'password123'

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

function section(title) {
  console.log(`\n=== ${title} ===`)
}

async function waitForApi() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${API_URL}/api/health`)).ok) return true
    } catch {
      /* 还没起来 */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  return false
}

async function main() {
  console.log(`桌面 E2E：api=${API_URL}`)

  if (!(await waitForApi())) {
    console.error(`Worker 未就绪：请先运行 npm run dev:worker（或使用 npm run test:e2e:desktop）`)
    process.exit(1)
  }

  // 用独立的 userData 目录，避免污染开发者本机的 electron-store
  const userDataDir = mkdtempSync(join(tmpdir(), 'assignment-desktop-'))

  const app = await electron.launch({
    args: ['.', `--user-data-dir=${userDataDir}`],
    cwd: root,
    env: {
      ...process.env,
      API_BASE_URL: API_URL,
      NODE_ENV: 'production',
      // 强制走 app:// 协议分支而非 dev server
      VITE_DEV_SERVER_URL: '',
    },
  })

  const errors = []

  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(20000)
    page.on('console', (message) => {
      if (message.type() === 'error' && !/Security Warning/.test(message.text())) {
        errors.push(message.text())
      }
    })
    page.on('pageerror', (error) => errors.push(String(error)))

    // -----------------------------------------------------------------
    section('1. 渲染层加载')
    // -----------------------------------------------------------------
    await page.getByRole('heading', { name: '登录' }).waitFor()

    const origin = await page.evaluate(() => window.location.origin)
    check('页面通过 app:// 协议加载（非 file://）', origin === 'app://bundle', `origin=${origin}`)

    const injected = await page.evaluate(() => window.__API_BASE_URL__)
    check('运行时注入的 API 地址可用', injected === API_URL, `注入值=${injected}`)

    const rootMounted = await page.evaluate(
      () => document.getElementById('root')?.children.length > 0,
    )
    check('React 已挂载（file:// 下这里会是 false 并白屏）', rootMounted)

    // -----------------------------------------------------------------
    section('2. 从 app:// 源调用 API（CORS）')
    // -----------------------------------------------------------------
    const corsProbe = await page.evaluate(async (apiUrl) => {
      try {
        const response = await fetch(`${apiUrl}/api/health`)
        return { ok: response.ok, status: response.status }
      } catch (error) {
        return { ok: false, error: String(error) }
      }
    }, API_URL)

    check(
      'Worker 接受 app://bundle 这个 Origin',
      corsProbe.ok,
      corsProbe.error ?? `status=${corsProbe.status}`,
    )

    // -----------------------------------------------------------------
    section('3. 注册流程（走真实界面）')
    // -----------------------------------------------------------------
    const username = `desktop_${runId}`
    await page.getByRole('link', { name: '去注册' }).click()
    await page.getByRole('heading', { name: '注册' }).waitFor()

    await page.fill('#username', username)
    await page.fill('#password', PASSWORD)
    await page.fill('#confirmPassword', PASSWORD)
    await page.fill('#nickname', '桌面用户')
    await page.getByRole('button', { name: '注册' }).click()

    await page.getByRole('heading', { name: '我的工作空间' }).waitFor()
    check('桌面端注册成功并进入工作空间列表', true)

    const token = await page.evaluate(() => localStorage.getItem('auth_token'))
    check('token 已写入本地存储', !!token)

    // -----------------------------------------------------------------
    section('4. 创建工作空间与作业')
    // -----------------------------------------------------------------
    const workspaceName = `桌面空间 ${runId}`
    await page.getByRole('button', { name: '创建工作空间' }).click()
    await page.getByPlaceholder('输入工作空间名称').fill(workspaceName)
    await page.getByRole('button', { name: '创建', exact: true }).click()

    const inviteCode = (await page.locator('p.font-mono.text-2xl').textContent())?.trim() ?? ''
    check('生成 6 位邀请码', /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(inviteCode), inviteCode)

    await page.getByRole('button', { name: '进入工作空间' }).click()
    await page.getByRole('heading', { name: workspaceName }).waitFor()

    const assignmentTitle = `桌面作业 ${runId}`
    await page.getByRole('button', { name: '新建作业' }).click()
    await page.getByPlaceholder('例如：软件工程课程设计').fill(assignmentTitle)
    await page.getByRole('button', { name: '保存' }).click()
    await page.getByRole('heading', { name: assignmentTitle }).waitFor()
    check('桌面端创建作业成功', true)

    // -----------------------------------------------------------------
    section('5. 看板与任务（含懒加载 chunk）')
    // -----------------------------------------------------------------
    await page.getByRole('button', { name: '打开看板' }).click()
    await page.locator('[data-testid^="column-"]').first().waitFor()
    check('看板四列渲染（路由懒加载 chunk 加载成功）', (await page.locator('[data-testid^="column-"]').count()) === 4)

    await page.getByRole('button', { name: '新建任务' }).click()
    await page.getByPlaceholder('例如：需求分析').fill(`桌面任务 ${runId}`)
    await page.getByRole('button', { name: '创建', exact: true }).click()
    await page.getByTestId('task-card').filter({ hasText: `桌面任务 ${runId}` }).waitFor()
    check('桌面端创建任务成功', true)

    // -----------------------------------------------------------------
    section('6. 刷新后会话保持（重新加载 app:// 页面）')
    // -----------------------------------------------------------------
    await page.reload()
    await page.getByTestId('task-card').filter({ hasText: `桌面任务 ${runId}` }).waitFor()
    check('重新加载后仍保持登录且数据存在', true)

    // -----------------------------------------------------------------
    section('7. 渲染进程无报错')
    // -----------------------------------------------------------------
    check('无 console error / pageerror', errors.length === 0, errors.slice(0, 2).join(' | '))

    const windowCount = app.windows().length
    check('只创建了一个窗口', windowCount === 1, `实际 ${windowCount}`)

    // 清理：删掉本次创建的测试数据
    if (token) {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {})
    }
  } catch (error) {
    failed += 1
    failures.push(`执行中断: ${error.message}`)
    console.error('\n执行中断:', error)
  } finally {
    await app.close().catch(() => {})
    rmSync(userDataDir, { recursive: true, force: true })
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
