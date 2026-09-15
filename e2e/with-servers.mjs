/**
 * 自包含的端到端测试运行器。
 *
 * 负责：
 *   1. 重放本地 D1 迁移（保证 schema 就绪）
 *   2. 启动 Worker (127.0.0.1:8787) 与前端 (127.0.0.1:5175)
 *   3. 等待二者就绪后运行端到端测试
 *   4. 无论成功失败都清理两个子进程
 *
 * 用法：
 *   node e2e/with-servers.mjs              # 跑 e2e/run.mjs（Web 双用户全流程）
 *   node e2e/with-servers.mjs --desktop    # 先构建 electron 产物，再跑 e2e/desktop.mjs
 *   E2E_HEADED=1 可切换到有头模式观察操作
 */
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const workerDir = join(root, 'worker')

// --web（默认）只跑 Web 双用户流程；--desktop 只跑桌面外壳；--all 两者都跑，
// 共用同一对服务进程，避免重复启停。
const RUN_ALL = process.argv.includes('--all')
const DESKTOP_MODE = process.argv.includes('--desktop') || RUN_ALL
const WEB_MODE = !process.argv.includes('--desktop') || RUN_ALL

const E2E_SCRIPTS = [
  ...(WEB_MODE ? [{ label: 'Web', command: 'node e2e/run.mjs' }] : []),
  ...(DESKTOP_MODE ? [{ label: '桌面', command: 'node e2e/desktop.mjs' }] : []),
]
const WEB_URL = 'http://127.0.0.1:5175'
const API_URL = 'http://127.0.0.1:8787'

const children = []
let shuttingDown = false

function start(label, command, cwd, extraEnv = {}) {
  const child = spawn(command, {
    cwd,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...extraEnv },
  })

  const prefix = `[${label}] `
  const relay = (stream) => {
    stream.setEncoding('utf8')
    stream.on('data', (chunk) => {
      // 只保留有信息量的行，避免把 wrangler/vite 的启动横幅刷满屏
      for (const line of chunk.split('\n')) {
        if (!line.trim()) continue
        if (/Proxy environment|MODULE_TYPELESS|Reparsing as ES module|trace-warnings|update available|Telemetry|Browserslist|update-db/i.test(line)) continue
        process.stdout.write(prefix + line + '\n')
      }
    })
  }
  relay(child.stdout)
  relay(child.stderr)

  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`${prefix}进程意外退出，退出码 ${code}`)
    }
  })

  children.push({ label, child })
  return child
}

/**
 * 终止所有子进程及其派生进程。
 *
 * `npm run dev` 会派生 wrangler，wrangler 再派生 workerd；只杀顶层 PID 会留下
 * 仍在监听端口的孤儿进程。Windows 上用 `taskkill /T` 杀整棵树，并且**必须等它
 * 执行完**再退出，否则 taskkill 还没跑完进程就没了。
 */
async function killAll() {
  shuttingDown = true

  const kills = []
  for (const { child } of children) {
    if (child.pid === undefined || child.exitCode !== null) continue

    if (process.platform === 'win32') {
      kills.push(
        new Promise((resolve) => {
          const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
            stdio: 'ignore',
          })
          killer.on('exit', resolve)
          killer.on('error', resolve)
        }),
      )
    } else {
      try {
        process.kill(-child.pid, 'SIGTERM')
      } catch {
        child.kill('SIGTERM')
      }
    }
  }

  await Promise.all(kills)
  // 给操作系统一点时间释放端口
  await new Promise((resolve) => setTimeout(resolve, 500))
}

async function run(command, cwd) {
  return new Promise((resolve) => {
    const child = spawn(command, { cwd, shell: true, stdio: 'inherit' })
    child.on('exit', (code) => resolve(code ?? 1))
  })
}

async function waitForReady(timeoutMs = 90000) {
  const deadline = Date.now() + timeoutMs
  let webOk = false
  let apiOk = false

  while (Date.now() < deadline) {
    try {
      if (!webOk) webOk = (await fetch(WEB_URL)).ok
    } catch {
      webOk = false
    }
    try {
      if (!apiOk) apiOk = (await fetch(`${API_URL}/api/health`)).ok
    } catch {
      apiOk = false
    }

    if (webOk && apiOk) return true
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  console.error(`等待服务就绪超时：web=${webOk} api=${apiOk}`)
  return false
}

async function main() {
  if (DESKTOP_MODE) {
    console.log('==> 构建 electron 产物（桌面外壳需要 dist/ 与 dist-electron/）')
    const buildCode = await run('npm run build:electron', root)
    if (buildCode !== 0) {
      console.error('electron 构建失败，终止')
      process.exit(buildCode)
    }
  }

  console.log('==> 应用本地 D1 迁移')
  const migrateCode = await run('npm run db:migrate:local', workerDir)
  if (migrateCode !== 0) {
    console.error('迁移失败，终止')
    process.exit(migrateCode)
  }

  console.log('==> 启动 Worker 与前端')
  start('worker', 'npm run dev', workerDir)
  start('web', 'npm run dev:vite', root)

  const ready = await waitForReady()
  if (!ready) {
    await killAll()
    process.exit(1)
  }
  console.log('==> 服务已就绪，开始端到端测试')

  let exitCode = 0
  for (const script of E2E_SCRIPTS) {
    console.log(`
----- ${script.label}端到端测试 (${script.command}) -----`)
    const code = await run(script.command, root)
    if (code !== 0 && exitCode === 0) exitCode = code
  }

  await killAll()
  console.log(exitCode === 0 ? '==> 端到端测试全部通过' : `==> 端到端测试失败（退出码 ${exitCode}）`)
  process.exit(exitCode)
}

process.on('SIGINT', async () => {
  await killAll()
  process.exit(130)
})

main()
