import { spawn } from 'node:child_process'
import { openSync, rmSync, statSync, truncateSync } from 'node:fs'
import { dial } from './dial'
import { createDrivers } from './drivers'
import { HOME, LOG, launchCommand, PROGRAM, readConfig, SERVICE_ENV } from './home'
import { pair } from './pair'
import { service } from './service/service'
import { updateFrom } from './update'
import { VERSION } from './version'

const MAX_LOG = 5 * 1024 * 1024
/** Khác 0 để trình quản lý dịch vụ tự chạy lại với bản mới. */
const RESTART = 75

/** Nhật ký chỉ ghi chuyện nối và ngắt, không bao giờ ghi nội dung tin hay khóa. */
const log = (text: string) => console.log(`${new Date().toISOString()} ${text}`)

function trimLog() {
  try {
    if (statSync(LOG).size > MAX_LOG) truncateSync(LOG)
  } catch {}
}

async function run() {
  const config = readConfig()
  if (!config) {
    log(
      'This machine is not connected. Get a new command in Simple: Settings, Agent connections, Add a machine',
    )
    process.exit(0)
  }
  trimLog()
  setInterval(trimLog, 3_600_000)
  log(`Simple Connector ${VERSION}`)
  const checkUpdate = async () => {
    if (await updateFrom(config.server).catch(() => false)) {
      log('Updated, restarting')
      stop()
      if (process.env[SERVICE_ENV]) process.exit(RESTART)
      runDetached()
      process.exit(0)
    }
  }
  const stop = dial({
    ...config,
    drivers: createDrivers(),
    log,
    onConnected: () => void checkUpdate(),
    onRevoked: () => {
      log('An admin disconnected this machine from Simple')
      process.exit(0)
    },
  })
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.on(signal, () => {
      stop()
      process.exit(0)
    })
  }
}

/** Máy không có trình quản lý dịch vụ, ví dụ trong container: vẫn chạy nền, chỉ không tự bật lại. */
function runDetached() {
  const output = openSync(LOG, 'a', 0o600)
  spawn(process.execPath, [PROGRAM, 'run'], {
    detached: true,
    stdio: ['ignore', output, output],
  }).unref()
}

async function connect(server: string, code: string) {
  const { name } = await pair(server, code)
  const found = await Promise.all(createDrivers().map((driver) => driver.find()))
  const usable = found.filter((agent) => agent && !agent.problem)
  if (await service().install())
    console.log(`Connected as "${name}". The connector starts by itself with this machine.`)
  else {
    runDetached()
    console.log(`Connected as "${name}". No service manager here, so after a restart run:`)
    console.log(`  ${launchCommand().join(' ')} run`)
  }
  if (usable.length > 0) console.log('Go back to Simple to choose your bots.')
  else if (found.some((agent) => agent?.problem === 'outdated')) {
    console.log('Hermes on this machine is too old. Run: hermes update')
  } else console.log('Hermes was not found. Install it and Simple will notice by itself.')
}

async function main([command, ...args]: string[]) {
  if (command === 'run') return run()
  if (command === 'connect' && args[0] && args[1]) return connect(args[0], args[1])
  if (command === 'uninstall') {
    await service().remove()
    rmSync(HOME, { recursive: true, force: true })
    console.log('Simple Connector removed.')
    return
  }
  console.log(`Simple Connector ${VERSION}\nconnect <Simple address> <code> | run | uninstall`)
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
