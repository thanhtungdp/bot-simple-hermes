import { type AuditSource, EVENT_SCHEMAS, Id } from '@simple/contracts'
import { auditLog, type Tx } from '@simple/db'
import { z } from 'zod'
import type { Logger } from '../platform/logger'
import { appendEvent } from '../platform/outbox'
import { enterRowScope } from '../platform/row-scope'
import type { Services } from '../platform/services'
import { noteSpeed } from '../platform/speed'
import { AppError } from './errors'
import { claimIdempotencyKey, storeIdempotentResponse } from './idempotency'
import type { AnyOperation, OperationContext } from './operation'
import type { Principal } from './principal'

export interface CallMeta {
  principal: Principal
  source: AuditSource
  traceId: string
  log: Logger
  idempotencyKey?: string
}

const Target = z.object({ id: Id })

const auditRow = (op: AnyOperation, meta: CallMeta, outcome: 'ok' | 'denied', input: unknown) => ({
  operation: op.name,
  source: meta.source,
  actorKind: meta.principal.kind,
  actorId: meta.principal.id,
  userId: meta.principal.userId,
  targetId: Target.safeParse(input).data?.id ?? null,
  outcome,
  traceId: meta.traceId,
})

function parseInput(op: AnyOperation, raw: unknown) {
  const parsed = op.input.safeParse(raw ?? {})
  if (parsed.success) return parsed.data
  const issues = parsed.error.issues.map((issue: z.core.$ZodIssue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
  throw new AppError('bad_request', 'Dữ liệu gửi lên không hợp lệ', issues)
}

function createContext(op: AnyOperation, meta: CallMeta, services: Services, tx: Tx) {
  const context: OperationContext = {
    tx,
    principal: meta.principal,
    get userId() {
      if (!meta.principal.userId) throw new AppError('forbidden', 'Thao tác này cần một người dùng')
      return meta.principal.userId
    },
    traceId: meta.traceId,
    log: meta.log,
    services,
    emit: (type, payload) => {
      if (!op.emits?.includes(type)) throw new Error(`${op.name} chưa khai báo sự kiện ${type}`)
      EVENT_SCHEMAS[type].parse(payload)
      return appendEvent(tx, type, payload, meta.traceId)
    },
  }
  return context
}

/**
 * Cửa duy nhất để chạy một thao tác, dùng chung cho REST, MCP và webhook nhận về.
 * Dữ liệu, sự kiện, nhật ký và mã chống trùng nằm trong cùng một giao dịch.
 */
export async function execute(
  services: Services,
  op: AnyOperation,
  rawInput: unknown,
  meta: CallMeta,
): Promise<unknown> {
  if (op.permission && !meta.principal.permissions.has(op.permission)) {
    await services.db.insert(auditLog).values(auditRow(op, meta, 'denied', rawInput))
    throw new AppError('forbidden', `Thiếu quyền ${op.permission}`)
  }
  const input = parseInput(op, rawInput)
  const started = performance.now()

  const response = await services.db.transaction(
    async (tx) => {
      // Đổi cấu trúc bảng cần quyền của chủ bảng. Người chỉ thấy một phần dòng đã bị `requireBase` chặn.
      const builds = op.kind === 'mutation' && op.permission === 'data.build'
      if (!builds) await enterRowScope(tx, meta.principal, op.kind === 'query')

      const claim =
        op.kind === 'mutation' && meta.idempotencyKey && !op.secretOutput
          ? { actorId: meta.principal.id, key: meta.idempotencyKey, operation: op.name, input }
          : undefined
      if (claim) {
        const replay = await claimIdempotencyKey(tx, claim)
        if (replay) return replay.response
      }

      const result = op.output.parse(await op.handler(createContext(op, meta, services, tx), input))

      if (claim) await storeIdempotentResponse(tx, claim, result)
      if (op.kind === 'mutation') {
        await tx.insert(auditLog).values(auditRow(op, meta, 'ok', input))
      }
      return result
    },
    { accessMode: op.kind === 'query' ? 'read only' : 'read write' },
  )
  noteSpeed(op.name, performance.now() - started)
  return response
}
