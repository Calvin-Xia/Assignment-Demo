/**
 * 端到端测试：驱动真实浏览器跑完整协作流程
 *
 * 前置条件（见 package.json 的 e2e 脚本）：
 *   - Worker 运行在 http://localhost:8787（wrangler dev，本地 D1 + R2）
 *   - 前端运行在 http://localhost:5175（vite dev）
 *
 * 直接运行：node e2e/run.mjs
 */
import { chromium } from 'playwright'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const WEB_URL = process.env.E2E_WEB_URL || 'http://127.0.0.1:5175'
const API_URL = process.env.E2E_API_URL || 'http://127.0.0.1:8787'
const HEADLESS = process.env.E2E_HEADED !== '1'
const SLOW_MO = Number(process.env.E2E_SLOWMO || 0)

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

/**
 * 网络抖动（如 ERR_NETWORK_CHANGED）会让单次导航失败，
 * 这里统一加重试，保证无人值守运行时结果稳定。
 */
async function navigate(page, action, attempts = 3) {
  let lastError
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      await action()
      return
    } catch (error) {
      lastError = error
      if (attempt < attempts - 1) await page.waitForTimeout(1000 * (attempt + 1))
    }
  }
  throw lastError
}

const reload = (page) =>
  navigate(page, () => page.reload({ waitUntil: 'domcontentloaded' }))

const goto = (page, url) =>
  navigate(page, () => page.goto(url, { waitUntil: 'domcontentloaded' }))

async function waitForReady(attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const [web, api] = await Promise.all([
        fetch(WEB_URL, { redirect: 'manual' }),
        fetch(`${API_URL}/api/health`),
      ])
      if (web.status < 500 && api.ok) return
    } catch {
      // 服务器还没起来，继续等
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error(
    [
      `服务器未就绪：请确认 ${WEB_URL} 与 ${API_URL} 都在运行。`,
      '  自动启动服务并跑完整流程：npm run test:e2e:full',
      '  或先手动执行 npm run dev，再运行 npm run test:e2e',
    ].join('\n'),
  )
}

/** 同名辅助：注册并返回浏览器上下文 */
async function registerUser(browser, { username, nickname }) {
  const context = await browser.newContext()
  const page = await context.newPage()
  page.setDefaultTimeout(20000)

  await goto(page, `${WEB_URL}/register`)
  await page.fill('#username', username)
  await page.fill('#password', PASSWORD)
  await page.fill('#confirmPassword', PASSWORD)
  await page.fill('#nickname', nickname)
  await page.getByRole('button', { name: '注册' }).click()

  await page.waitForURL((url) => !url.pathname.startsWith('/register'), { timeout: 20000 })
  await page.getByRole('heading', { name: '我的工作空间' }).waitFor()

  return { context, page }
}

async function main() {
  console.log(`E2E 目标: web=${WEB_URL} api=${API_URL}`)
  await waitForReady()

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO })
  const workDir = mkdtempSync(join(tmpdir(), 'assignment-e2e-'))
  const uploadPath = join(workDir, '需求文档.txt')
  const uploadContent = `端到端上传测试 ${runId}`
  writeFileSync(uploadPath, uploadContent)

  const userA = { username: `alice_${runId}`, nickname: '组长Alice' }
  const userB = { username: `bob_${runId}`, nickname: '组员Bob' }

  let taskTitle = `需求分析 ${runId}`
  let assignmentTitle = `软件工程课程设计 ${runId}`
  let workspaceName = `测试空间 ${runId}`
  let inviteCode = ''

  try {
    // -----------------------------------------------------------------
    section('1. 注册与登录（用户 A）')
    // -----------------------------------------------------------------
    const a = await registerUser(browser, userA)
    const pageA = a.page

    const tokenA = await pageA.evaluate(() => localStorage.getItem('auth_token'))
    check('注册后写入 auth_token', !!tokenA)

    const meResponse = await fetch(`${API_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    })
    check('token 可用于访问 /api/auth/me', meResponse.ok)

    await reload(pageA)
    await pageA.getByRole('heading', { name: '我的工作空间' }).waitFor()
    check('刷新后仍保持登录（会话有效）', !pageA.url().includes('/login'))

    // -----------------------------------------------------------------
    section('2. 创建工作空间并生成邀请码')
    // -----------------------------------------------------------------
    await pageA.getByRole('button', { name: '创建工作空间' }).click()
    await pageA.getByPlaceholder('输入工作空间名称').fill(workspaceName)
    await pageA.getByRole('button', { name: '创建', exact: true }).click()

    const inviteCodeLocator = pageA.locator('p.font-mono.text-2xl')
    await inviteCodeLocator.waitFor()
    inviteCode = (await inviteCodeLocator.textContent())?.trim() ?? ''

    check('邀请码为 6 位', /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(inviteCode), `实际: ${inviteCode}`)

    await pageA.getByRole('button', { name: '进入工作空间' }).click()
    await pageA.getByRole('heading', { name: workspaceName }).waitFor()
    check('进入工作空间后显示空间名称', true)

    // -----------------------------------------------------------------
    section('3. 创建作业')
    // -----------------------------------------------------------------
    await pageA.getByRole('button', { name: '新建作业' }).click()
    await pageA.getByPlaceholder('例如：软件工程课程设计').fill(assignmentTitle)
    await pageA.getByPlaceholder('可选').first().fill('软件工程')
    await pageA.getByRole('button', { name: '保存' }).click()

    await pageA.getByRole('heading', { name: assignmentTitle }).waitFor()
    check('作业出现在列表中', true)

    // -----------------------------------------------------------------
    section('4. 看板：创建任务')
    // -----------------------------------------------------------------
    await pageA.getByRole('button', { name: '打开看板' }).click()
    await pageA.getByRole('heading', { name: assignmentTitle }).waitFor()
    await pageA.locator('[data-testid^="column-"]').first().waitFor()
    const columnCount = await pageA.locator('[data-testid^="column-"]').count()
    check('看板加载出四个状态列', columnCount === 4, `实际: ${columnCount}`)

    const createdTasks = ['任务A', '任务B', '任务C']
    for (const title of createdTasks) {
      await pageA.getByRole('button', { name: '新建任务' }).click()
      await pageA.getByPlaceholder('例如：需求分析').fill(`${title} ${runId}`)
      await pageA.getByRole('button', { name: '创建', exact: true }).click()
      await pageA.getByTestId('task-card').filter({ hasText: `${title} ${runId}` }).waitFor()
    }

    const todoColumn = pageA.getByTestId('column-todo')
    check(
      '三个任务都进入「待办」列',
      (await todoColumn.getByTestId('task-card').count()) === 3,
      `实际: ${await todoColumn.getByTestId('task-card').count()}`,
    )

    // -----------------------------------------------------------------
    section('5. 看板：拖拽排序（跨列）')
    // -----------------------------------------------------------------
    const cardA = pageA.getByTestId('task-card').filter({ hasText: `任务A ${runId}` })
    const inProgressColumn = pageA.getByTestId('column-in_progress')

    await cardA.dragTo(inProgressColumn)

    await pageA
      .getByTestId('column-in_progress')
      .getByTestId('task-card')
      .filter({ hasText: `任务A ${runId}` })
      .waitFor({ timeout: 15000 })

    check('拖拽后任务A 出现在「进行中」列', true)
    check(
      '「待办」列剩余 2 个任务',
      (await pageA.getByTestId('column-todo').getByTestId('task-card').count()) === 2,
    )

    // 拖拽结果必须持久化：刷新后仍在「进行中」
    await reload(pageA)
    await pageA
      .getByTestId('column-in_progress')
      .getByTestId('task-card')
      .filter({ hasText: `任务A ${runId}` })
      .waitFor()
    check('刷新后拖拽结果已持久化（乐观更新已落库）', true)

    // -----------------------------------------------------------------
    section('6. 任务详情：编辑 / 评论 / 上传文件')
    // -----------------------------------------------------------------
    taskTitle = `${taskTitle}`
    await pageA
      .getByTestId('column-in_progress')
      .getByTestId('task-card')
      .filter({ hasText: `任务A ${runId}` })
      .click()

    await pageA.getByRole('dialog').waitFor()
    check('点击卡片打开任务详情弹窗', true)

    // 编辑标题与负责人
    await pageA.getByRole('button', { name: '编辑' }).click()
    const titleInput = pageA.getByRole('dialog').locator('input').first()
    await titleInput.fill(taskTitle)
    await pageA.getByRole('button', { name: '保存' }).click()
    await pageA.getByRole('heading', { name: taskTitle }).waitFor()
    check('编辑任务标题成功', true)

    // 添加评论
    const commentText = `这个任务开始处理了 ${runId}`
    await pageA.getByPlaceholder(/写下你的评论/).fill(commentText)
    await pageA.getByRole('button', { name: '发送评论' }).click()
    await pageA.getByRole('dialog').getByText(commentText).waitFor()
    check('评论添加成功并显示', true)

    // 上传文件
    await pageA.setInputFiles('input[type="file"]', uploadPath)
    await pageA.getByRole('dialog').getByText('需求文档.txt').waitFor({ timeout: 20000 })
    check('文件上传成功并出现在资源列表', true)

    // 关闭弹窗
    await pageA.keyboard.press('Escape')
    await pageA.getByRole('dialog').waitFor({ state: 'hidden' })

    // 评论与资源在刷新后仍然存在
    await reload(pageA)
    await pageA
      .getByTestId('column-in_progress')
      .getByTestId('task-card')
      .filter({ hasText: taskTitle })
      .click()
    await pageA.getByRole('dialog').waitFor()
    await pageA.getByRole('dialog').getByText(commentText).waitFor()
    check('刷新后评论持久化', true)
    await pageA.getByRole('dialog').getByText('需求文档.txt').waitFor()
    check('刷新后文件资源持久化', true)

    // 文件下载内容校验
    const downloadPromise = pageA.waitForEvent('download', { timeout: 20000 })
    await pageA.getByRole('button', { name: '下载' }).click()
    const download = await downloadPromise
    const downloadStream = await download.createReadStream()
    const chunks = []
    for await (const chunk of downloadStream) chunks.push(chunk)
    const downloaded = Buffer.concat(chunks).toString('utf8')
    check(
      '下载文件内容与上传一致',
      downloaded.trim() === uploadContent.trim(),
      `期望: ${uploadContent} 实际: ${downloaded}`,
    )

    await pageA.keyboard.press('Escape')

    // -----------------------------------------------------------------
    section('7. 多用户协作（用户 B 加入）')
    // -----------------------------------------------------------------
    const b = await registerUser(browser, userB)
    const pageB = b.page

    const emptyState = pageB.getByText('还没有工作空间')
    await emptyState.waitFor()
    check('用户B 的账号看到空的工作空间列表', await emptyState.isVisible())

    await pageB.getByRole('button', { name: '加入工作空间' }).click()
    await pageB.getByPlaceholder('例如 A3K9X2').fill(inviteCode)
    await pageB.getByRole('button', { name: '加入', exact: true }).click()

    await pageB.getByRole('heading', { name: workspaceName }).waitFor()
    check('用户B 用邀请码成功加入工作空间', true)
    await pageB.getByText('2 名成员').waitFor()
    check('成员数变为 2', true)

    // B 能看到 A 创建的作业与任务
    await pageB.getByRole('button', { name: '打开看板' }).click()
    await pageB
      .getByTestId('column-in_progress')
      .getByTestId('task-card')
      .filter({ hasText: taskTitle })
      .waitFor()
    check('用户B 能看到用户A 创建的任务', true)

    // B 修改任务状态
    await pageB
      .getByTestId('column-in_progress')
      .getByTestId('task-card')
      .filter({ hasText: taskTitle })
      .click()
    await pageB.getByRole('dialog').waitFor()
    await pageB.getByRole('button', { name: '编辑' }).click()

    // Radix Select：点开状态下拉并选「已完成」
    await pageB.getByRole('dialog').getByRole('combobox').first().click()
    await pageB.getByRole('option', { name: '已完成' }).click()
    await pageB.getByRole('button', { name: '保存' }).click()

    const doneBadge = pageB.getByRole('dialog').getByText('已完成')
    await doneBadge.waitFor()
    check('用户B 可以把任务状态改为「已完成」', true)

    // B 添加评论
    const commentB = `我来收尾 ${runId}`
    await pageB.getByPlaceholder(/写下你的评论/).fill(commentB)
    await pageB.getByRole('button', { name: '发送评论' }).click()
    await pageB.getByRole('dialog').getByText(commentB).waitFor()
    check('用户B 添加评论成功', true)

    // 重复加入应报错
    await pageB.keyboard.press('Escape')
    await pageB.getByRole('link', { name: '作业', exact: true }).click()
    await pageB.getByRole('heading', { name: workspaceName }).waitFor()

    // -----------------------------------------------------------------
    section('8. 用户A 看到用户B 的改动（刷新后同步）')
    // -----------------------------------------------------------------
    const pageAReloaded = a.page
    await reload(pageAReloaded)
    await pageAReloaded
      .getByTestId('column-done')
      .getByTestId('task-card')
      .filter({ hasText: taskTitle })
      .waitFor()
    check('用户A 刷新后看到任务已被移到「已完成」', true)

    await pageAReloaded
      .getByTestId('column-done')
      .getByTestId('task-card')
      .filter({ hasText: taskTitle })
      .click()
    await pageAReloaded.getByRole('dialog').waitFor()
    await pageAReloaded.getByRole('dialog').getByText(commentB).waitFor()
    check('用户A 能看到用户B 的评论', true)
    await pageAReloaded.keyboard.press('Escape')

    // -----------------------------------------------------------------
    section('9. 成员管理')
    // -----------------------------------------------------------------
    await pageAReloaded.getByRole('link', { name: '成员', exact: true }).click()
    await pageAReloaded.getByRole('heading', { name: '成员管理' }).waitFor()
    await pageAReloaded.getByText('组员Bob').waitFor()
    check('成员页显示两位成员', true)

    // 管理员移除成员
    const removeButtons = pageAReloaded.getByRole('button', { name: '移除成员' })
    check('管理员看到移除成员按钮', (await removeButtons.count()) === 1)

    // -----------------------------------------------------------------
    section('10. 归档 / 删除 / 权限')
    // -----------------------------------------------------------------
    await pageAReloaded.getByRole('link', { name: '作业', exact: true }).click()
    await pageAReloaded.getByRole('heading', { name: workspaceName }).waitFor()

    // 归档作业
    await pageAReloaded.getByRole('button', { name: '作业操作' }).click()
    await pageAReloaded.getByRole('menuitem', { name: '归档' }).click()
    await pageAReloaded.getByText('还没有作业，点击「新建作业」开始').waitFor()
    check('归档后作业从「进行中」列表移除', true)

    await pageAReloaded.getByRole('button', { name: '已归档' }).click()
    await pageAReloaded.getByRole('heading', { name: assignmentTitle }).waitFor()
    check('「已归档」筛选能看到该作业', true)

    // 取消归档
    await pageAReloaded.getByRole('button', { name: '作业操作' }).click()
    await pageAReloaded.getByRole('menuitem', { name: '取消归档' }).click()
    await pageAReloaded.getByRole('button', { name: '进行中' }).click()
    await pageAReloaded.getByRole('heading', { name: assignmentTitle }).waitFor()
    check('取消归档后作业回到「进行中」', true)

    // -----------------------------------------------------------------
    section('11. 会话失效处理')
    // -----------------------------------------------------------------
    await pageAReloaded.evaluate(() => localStorage.setItem('auth_token', 'invalid-token-xyz'))
    await reload(pageAReloaded)
    await pageAReloaded.getByRole('heading', { name: '登录' }).waitFor({ timeout: 20000 })
    check('无效 token 会被重定向到登录页', true)

    // 重新登录后恢复
    await pageAReloaded.fill('#username', userA.username)
    await pageAReloaded.fill('#password', PASSWORD)
    await pageAReloaded.getByRole('button', { name: '登录' }).click()
    await pageAReloaded.getByRole('heading', { name: '我的工作空间' }).waitFor()
    check('重新登录成功', true)

    // -----------------------------------------------------------------
    section('12. 登出')
    // -----------------------------------------------------------------
    // 记录当前正在使用的 session token：登出只应作废这一个会话。
    const tokenBeforeLogout = await pageAReloaded.evaluate(() =>
      localStorage.getItem('auth_token'),
    )
    await pageAReloaded.getByRole('button', { name: '登出' }).click()
    await pageAReloaded.getByRole('heading', { name: '登录' }).waitFor()
    check('登出后跳转登录页', true)

    const tokenAfterLogout = await pageAReloaded.evaluate(() =>
      localStorage.getItem('auth_token'),
    )
    check('登出后本地 token 已清除', !tokenAfterLogout)

    await goto(pageAReloaded, `${WEB_URL}/`)
    await pageAReloaded.getByRole('heading', { name: '登录' }).waitFor()
    check('登出后访问受保护路由被拦截', true)

    // 当前会话的 token 必须在服务端失效（软删除，而非仅清本地）
    const staleCheck = await fetch(`${API_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${tokenBeforeLogout}` },
    })
    check(
      '登出后该会话 token 在服务端已失效',
      staleCheck.status === 401,
      `状态: ${staleCheck.status}`,
    )

    // 反过来：另一台设备（注册时拿到的 tokenA）的会话不应被误伤
    const otherSession = await fetch(`${API_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    })
    check(
      '其他设备的会话不受登出影响（多设备登录）',
      otherSession.status === 200,
      `状态: ${otherSession.status}`,
    )

    // 恢复 A 的会话用于后续（可选）删除测试
    await pageAReloaded.fill('#username', userA.username)
    await pageAReloaded.fill('#password', PASSWORD)
    await pageAReloaded.getByRole('button', { name: '登录' }).click()
    await pageAReloaded.getByRole('heading', { name: '我的工作空间' }).waitFor()

    // -----------------------------------------------------------------
    section('13. 级联删除')
    // -----------------------------------------------------------------
    await pageAReloaded.getByRole('heading', { name: workspaceName }).click()
    await pageAReloaded.getByRole('heading', { name: workspaceName }).waitFor()

    pageAReloaded.once('dialog', (dialog) => dialog.accept())
    await pageAReloaded.getByRole('button', { name: '作业操作' }).click()
    await pageAReloaded.getByRole('menuitem', { name: '删除' }).click()

    await pageAReloaded.getByText('还没有作业，点击「新建作业」开始').waitFor()
    check('删除作业后列表为空', true)

    await b.context.close()
    await a.context.close()
  } catch (error) {
    failed += 1
    failures.push(`执行中断: ${error.message}`)
    console.error('\n执行中断:', error)
  } finally {
    await browser.close()
    rmSync(workDir, { recursive: true, force: true })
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
