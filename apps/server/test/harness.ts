import { createHmac } from 'node:crypto'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Writable } from 'node:stream'
import { PERMISSIONS, type Permission, type Role } from '@simple/contracts'
import { createDatabase, sessions, users } from '@simple/db'
import pino from 'pino'
import { inject } from 'vitest'
import { createApp } from '../src/http/app'
import { createJobs } from '../src/jobs'
import { issueApiKey } from '../src/modules/api-keys'
import { loadConfig } from '../src/platform/config'
import { createSecretBox } from '../src/platform/crypto'
import { createLogger, type Logger } from '../src/platform/logger'
import type { Services } from '../src/platform/services'
import { createMemoryStorage } from './memory-storage'

type Json = Record<string, unknown>

/** Ghi log thật vào bộ nhớ để kiểm tra được là không lộ nội dung. */
async function captureLogger(services: Services['config']) {
  const lines: string[] = []
  const real = await createLogger({ ...services, LOG_LEVEL: 'debug' }, 'test')
  const sink = new Writable({
    write(chunk, _encoding, done) {
      lines.push(String(chunk))
      done()
    },
  })
  const stream = (real as unknown as Record<symbol, unknown>)[pino.symbols.streamSym]
  Object.assign(stream as object, { write: (line: string) => sink.write(line) })
  return { log: real as Logger, lines }
}

export async function createHarness(env: Record<string, string> = {}) {
  const config = loadConfig({
    DATABASE_URL: inject('databaseUrl'),
    APP_SECRET: Buffer.alloc(32, 7).toString('base64'),
    PUBLIC_URL: 'https://simple.test',
    DATA_DIR: await mkdtemp(join(tmpdir(), 'simple-')),
    ...env,
  })
  const database = createDatabase(config.DATABASE_URL, { max: 10 })
  const services: Services = {
    config,
    db: database.db,
    secrets: createSecretBox(config.APP_SECRET),
    storage: createMemoryStorage(),
  }
  const { log, lines } = await captureLogger(config)
  const app = await createApp(services, log)

  const createUser = async (
    role: Role = 'owner',
    permissions: readonly Permission[] = PERMISSIONS,
  ) => {
    const [user] = await services.db
      .insert(users)
      .values({ name: 'Anh Tùng', email: `${crypto.randomUUID()}@simple.test`, role })
      .returning()
    if (!user) throw new Error('Không tạo được người dùng thử')
    const { token, key } = await issueApiKey(services.db, {
      userId: user.id,
      name: 'Khóa thử',
      permissions: [...permissions],
    })
    return { user, token, key }
  }

  /** Cookie của một phiên đăng nhập thật, cho những chỗ không nhận khóa API. */
  const signIn = async (role: Role) => {
    const { user } = await createUser(role)
    const token = crypto.randomUUID()
    const expiresAt = new Date(Date.now() + 3_600_000)
    await services.db.insert(sessions).values({ userId: user.id, token, expiresAt })
    const signature = createHmac('sha256', config.APP_SECRET).update(token).digest('base64')
    return `__Secure-simple.session_token=${encodeURIComponent(`${token}.${signature}`)}`
  }

  const call = async (
    token: string | undefined,
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    url: string,
    payload?: Json,
    headers: Record<string, string> = {},
  ) => {
    const response = await app.inject({
      method,
      url,
      payload,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    })
    return { status: response.statusCode, headers: response.headers, body: response.json() }
  }

  return {
    app,
    services,
    log,
    lines,
    createUser,
    signIn,
    call,
    jobs: createJobs(services, log),
    close: async () => {
      await app.close()
      await database.close()
    },
  }
}

export type Harness = Awaited<ReturnType<typeof createHarness>>
