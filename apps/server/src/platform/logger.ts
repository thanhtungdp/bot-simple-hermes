import { join } from 'node:path'
import pino, { type Logger, type SerializedError } from 'pino'
import type { Config } from './config'

export type { Logger } from 'pino'

const REDACT = [
  'authorization',
  'cookie',
  'secret',
  'password',
  'token',
  'text',
  'credential',
  'req.headers.authorization',
  'req.headers.cookie',
  '*.authorization',
  '*.cookie',
  '*.secret',
  '*.password',
  '*.token',
  '*.text',
  '*.credential',
]

interface DatabaseError extends Error {
  severity: string
  code: string
  table?: string
  constraint?: string
}

const isDatabaseError = (error: unknown): error is DatabaseError =>
  error instanceof Error && 'severity' in error && 'code' in error

/**
 * Lời báo lỗi và chi tiết từ PostgreSQL có thể chứa cả nội dung tin và khóa, còn Drizzle
 * kèm tham số truy vấn. Với các lỗi đó chỉ giữ phần giúp tìm nguyên nhân.
 */
export function serializeError(error: unknown): Partial<SerializedError> | unknown {
  if (!(error instanceof Error)) return error
  const { query, cause } = error as Error & { query?: string }
  const source = query && cause instanceof Error ? cause : error
  if (isDatabaseError(source)) {
    const { code, table, constraint } = source
    return { type: 'DatabaseError', code, table, constraint, query, stack: stackFrames(error) }
  }
  return {
    type: source.name,
    message: source.message,
    query,
    stack: query ? stackFrames(error) : error.stack,
  }
}

const stackFrames = (error: Error) =>
  error.stack
    ?.split('\n')
    .filter((line) => /^\s+at /.test(line))
    .join('\n')

export async function createLogger(config: Config, service: string): Promise<Logger> {
  const options: pino.LoggerOptions = {
    level: config.LOG_LEVEL,
    base: { service },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: { paths: REDACT, censor: '[đã che]' },
    serializers: { err: serializeError },
  }
  if (!config.LOG_DIR) return pino(options)

  const { default: roll } = await import('pino-roll')
  const file = await roll({
    file: join(config.LOG_DIR, service),
    extension: '.log',
    frequency: 'daily',
    dateFormat: 'yyyy-MM-dd',
    size: '50m',
    mkdir: true,
    limit: { count: config.LOG_RETENTION_DAYS, removeOtherLogFiles: true },
  })
  return pino(options, pino.multistream([{ stream: process.stdout }, { stream: file }]))
}
