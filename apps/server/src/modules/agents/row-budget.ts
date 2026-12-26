import { agentRuns, approvals, type Db, dataTables, type Tx } from '@simple/db'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { notifyLive } from '../../platform/live'
import { appendEvent } from '../../platform/outbox'

/** Số dòng bot đọc được cho một lần hỏi, khi người hỏi không có quyền xuất dữ liệu. */
export const ROWS_PER_RUN = 200
const DEFAULT_LIMIT = 100

type Input = Record<string, unknown>
interface Call {
  principal: Principal
  runId: string
  input: Input
}

/** Giữ chỗ trước khi đọc, để bot gọi nhiều lần cùng lúc cũng không vượt mức. */
async function reserve(db: Db, runId: string, wanted: number) {
  return db.transaction(async (tx) => {
    const [run] = await tx
      .select({ rowsRead: agentRuns.rowsRead, readsAll: agentRuns.readsAll })
      .from(agentRuns)
      .where(eq(agentRuns.id, runId))
      .for('update')
    if (!run) return { taken: 0, readsAll: false }
    if (run.readsAll) {
      await tx
        .update(approvals)
        .set({ deliveredAt: new Date() })
        .where(
          and(
            eq(approvals.runId, runId),
            eq(approvals.kind, 'rows'),
            isNull(approvals.deliveredAt),
          ),
        )
      return { taken: wanted, readsAll: true }
    }
    const taken = Math.max(0, Math.min(wanted, ROWS_PER_RUN - run.rowsRead))
    if (taken > 0) await addRead(tx, runId, taken)
    return { taken, readsAll: false }
  })
}

const addRead = (db: Db | Tx, runId: string, rows: number) =>
  db
    .update(agentRuns)
    .set({ rowsRead: sql`${agentRuns.rowsRead} + ${rows}` })
    .where(eq(agentRuns.id, runId))

/** Xin người duyệt một lần cho mỗi lượt. Trả về lời nhắn cho bot. */
async function askForMore(db: Db, runId: string, tableId: string): Promise<string> {
  return db.transaction(async (tx) => {
    const [table] = await tx
      .select({ name: dataTables.name })
      .from(dataTables)
      .where(eq(dataTables.id, tableId))
    const title = `Đọc hơn ${ROWS_PER_RUN} dòng của bảng ${table?.name ?? ''}`.trim()
    const [created] = await tx
      .insert(approvals)
      .values({
        runId,
        kind: 'rows',
        externalId: 'simple-rows',
        context: {},
        title,
        choices: ['once', 'deny'],
      })
      .onConflictDoNothing()
      .returning({ id: approvals.id })
    if (!created) {
      const [old] = await tx
        .select({ decision: approvals.decision })
        .from(approvals)
        .where(and(eq(approvals.runId, runId), eq(approvals.kind, 'rows')))
      if (old?.decision === 'deny') return 'Yêu cầu đọc thêm đã bị từ chối, đừng xin lại'
    } else {
      const [run] = await tx.select().from(agentRuns).where(eq(agentRuns.id, runId))
      if (run) {
        const { conversationId, agentId } = run
        await appendEvent(
          tx,
          'approval.requested',
          { runId, conversationId, agentId, approvalId: created.id, title },
          runId,
        )
        await notifyLive(tx, { type: 'approvals' })
        await notifyLive(tx, { type: 'run', conversationId, runId })
      }
    }
    return 'Đã gửi yêu cầu duyệt. Hãy trả lời là đang chờ duyệt rồi dừng, được duyệt thì Simple tự giao lại việc này cho bạn'
  })
}

/**
 * Bot đọc dòng thay một người không có quyền xuất dữ liệu: tối đa 200 dòng cho mỗi lần hỏi, để
 * không ai nhờ bot chép cả bảng ra ngoài. Cần nhiều hơn thì phải có người duyệt.
 */
export async function readWithin(
  db: Db,
  { principal, runId, input }: Call,
  read: (input: Input) => Promise<unknown>,
): Promise<unknown> {
  if (principal.permissions.has('data.export')) return read(input)
  const paged = !('id' in input)
  const asked = typeof input.limit === 'number' ? input.limit : DEFAULT_LIMIT
  const { taken, readsAll } = await reserve(db, runId, paged ? asked : 1)
  if (readsAll) return read(input)
  if (taken <= 0) {
    // Vẫn gọi thử, để bảng không được xem thì báo đúng lỗi đó chứ không đi xin duyệt.
    await read(paged ? { ...input, limit: 1 } : input)
    const reply = await askForMore(db, runId, String(input.tableId))
    throw new AppError(
      'forbidden',
      `Mỗi lần hỏi chỉ đọc được ${ROWS_PER_RUN} dòng. Muốn đếm hay tính tổng thì dùng records_summarize. ${reply}`,
    )
  }
  let used = 0
  try {
    const result = await read(paged ? { ...input, limit: taken } : input)
    used = paged ? (result as { items: unknown[] }).items.length : 1
    return result
  } finally {
    if (used < taken) await addRead(db, runId, used - taken)
  }
}
