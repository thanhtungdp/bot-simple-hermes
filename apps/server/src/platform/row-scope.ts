import type { Db, Tx } from '@simple/db'
import { type SQLWrapper, sql } from 'drizzle-orm'
import type { Principal } from '../kernel/principal'
import { readsAt, STRUCTURE } from './structure'

/**
 * Từ đây tới hết giao dịch, PostgreSQL tự bỏ những dòng người này không được xem, kể cả ở câu truy
 * vấn quên lọc. Ai không vướng quy tắc nào thì giao dịch chạy như thường. Bot thì theo người đang
 * hỏi nó. Việc nền không đi qua đây.
 */
export async function enterRowScope(tx: Tx, { userId }: Principal, reads = false) {
  if (reads) {
    const enter = userId ? sql`public.simple_enter(${userId}::uuid)` : sql`false`
    const { rows } = await tx.execute<{ version: string }>(
      sql`select ${STRUCTURE} as version, ${enter} as entered`,
    )
    if (rows[0]) readsAt(tx, rows[0].version)
    return
  }
  if (userId) await tx.execute(sql`select public.simple_enter(${userId}::uuid)`)
}

/**
 * Điều kiện: người này thấy được dòng này. Dùng ở nơi phải xét nhiều người một lượt, như gửi bình
 * luận. Bảng bị che thì không dòng nào thấy được. Chưa xét quyền trên bộ dữ liệu.
 */
export const seesRow = (
  userId: SQLWrapper | string,
  tableId: SQLWrapper | string,
  recordId: SQLWrapper | string,
) => sql<boolean>`public.simple_sees_row(${userId}::uuid, ${tableId}::uuid, ${recordId}::uuid)`

/** Người này xem được bảng này: có một nhóm cho vào bộ mà không che bảng. */
export const seesTable = (userId: SQLWrapper | string, tableId: SQLWrapper | string) =>
  sql<boolean>`public.simple_sees_table(${userId}::uuid, ${tableId}::uuid)`

/** Trong những dòng này, dòng nào còn đó, kể cả khi người gọi không được xem. */
export async function aliveRows(tx: Db | Tx, tableId: string, ids: readonly string[]) {
  if (ids.length === 0) return new Set<string>()
  const { rows } = await tx.execute<{ id: string }>(
    sql`select public.simple_alive(${tableId}::uuid, ${sql.param([...ids])}::uuid[]) as id`,
  )
  return new Set(rows.map(({ id }) => id))
}
