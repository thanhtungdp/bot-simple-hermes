import { type ChildProcess, spawn } from 'node:child_process'
import { createReadStream, createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import type { Config } from '../../../platform/config'

/** Thông tin kết nối đi qua biến môi trường, để mật khẩu không hiện trong danh sách tiến trình. */
function connectionEnv({ DATABASE_URL }: Config) {
  const url = new URL(DATABASE_URL)
  return {
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1),
  }
}

function run(config: Config, command: string, args: string[]) {
  const [program = command, ...rest] = [
    ...config.PG_TOOLS_PREFIX.split(' ').filter(Boolean),
    command,
    ...args,
  ]
  return spawn(program, rest, {
    env: { ...process.env, ...connectionEnv(config) },
    stdio: ['pipe', 'pipe', 'pipe'],
  })
}

/** Chờ lệnh xong. Lỗi chỉ kèm dòng đầu, vì các dòng sau có thể chứa dữ liệu. */
function finished(name: string, child: ChildProcess) {
  let message = ''
  child.stderr?.on('data', (chunk) => {
    if (message.length < 2_000) message += chunk
  })
  return new Promise<void>((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${name} dừng với mã ${code}: ${message.trim().split('\n')[0]}`)),
    )
  })
}

export async function dumpDatabase(config: Config, file: string) {
  const child = run(config, 'pg_dump', ['--format=custom', '--no-owner', '--no-privileges'])
  await Promise.all([
    finished('pg_dump', child),
    pipeline(child.stdout, createWriteStream(file, { mode: 0o600 })),
  ])
}

/** Dọn sạch trước, vì bản đang chạy có thể có những bảng mà bản sao lưu chưa biết. */
const BEGIN = `begin; drop schema if exists public, drizzle, data cascade; create schema public;\n`

/** Thay toàn bộ dữ liệu trong một giao dịch: hoặc xong hết, hoặc còn nguyên như cũ. */
export async function replaceDatabase(config: Config, file: string) {
  const reader = run(config, 'pg_restore', ['--no-owner', '--no-privileges', '--file=-'])
  const writer = run(config, 'psql', [
    '--no-psqlrc',
    '--quiet',
    '--set=ON_ERROR_STOP=1',
    '--output=/dev/null',
  ])
  const script = async function* () {
    yield BEGIN
    yield* reader.stdout
    // Chỉ chốt khi đã đọc trọn bản sao lưu. Đứt giữa chừng thì PostgreSQL tự bỏ hết.
    await readDone
    yield 'commit;\n'
  }
  const readDone = finished('pg_restore', reader)
  const writeDone = finished('psql', writer)
  const results = await Promise.allSettled([
    readDone,
    writeDone,
    pipeline(createReadStream(file), reader.stdin),
    pipeline(script, writer.stdin),
  ])
  // Lỗi của psql và pg_restore nói đúng nguyên nhân, lỗi còn lại thường chỉ là đường ống bị đứt.
  const failed = [results[1], results[0], results[2], results[3]].find(
    (item) => item?.status === 'rejected',
  )
  if (failed?.status === 'rejected') throw failed.reason
}
