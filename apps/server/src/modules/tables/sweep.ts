import { type Db, dataTables, type Tx } from '@simple/db'
import { and, eq, isNotNull, isNull, type SQL, sql } from 'drizzle-orm'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { columnOf, searchText, storeOf } from './columns'
import { roughCount } from './store'
import { findFields, lockTable } from './tables.repo'

/** Bảng nhỏ thì dọn ngay trong lúc sửa cột. */
const AT_ONCE = 20_000
const BATCH = 5_000

/**
 * Viết lại chữ tìm kiếm và bỏ các lựa chọn không còn, cho một khoảng dòng. Dòng nào đúng rồi thì
 * không đụng tới.
 */
async function sweepRange(tx: Tx, tableId: string, range: SQL) {
  const fields = await findFields(tx, [tableId])
  const store = storeOf(tableId)
  const search = searchText(fields)
  const selects = fields.flatMap((field) => {
    if (field.type !== 'select' || !field.column) return []
    const column = columnOf(field)
    const ids = sql`${sql.param(field.choices.map(({ id }) => id))}::uuid[]`
    return [{ name: sql.identifier(field.column), column, stale: sql`${column} <> all(${ids})` }]
  })
  const sets = [
    sql`search = ${search}`,
    ...selects.map(
      ({ name, column, stale }) => sql`${name} = case when ${stale} then null else ${column} end`,
    ),
  ]
  const wrong = [sql`search is distinct from ${search}`, ...selects.map(({ stale }) => stale)]
  await tx.execute(sql`
    update ${store} set ${sql.join(sets, sql`, `)}
    where ${range} and (${sql.join(wrong, sql` or `)})`)
}

/** Bảng lớn thì để Worker dọn từng phần, người đang sửa không phải chờ. */
export async function requestSweep(tx: Tx, tableId: string) {
  if ((await roughCount(tx, tableId)) <= AT_ONCE) return sweepRange(tx, tableId, sql`true`)
  await tx.update(dataTables).set({ sweepAt: new Date() }).where(eq(dataTables.id, tableId))
}

async function sweepTable(db: Db, tableId: string, requestedAt: Date) {
  const { rows } = await db.execute<{ last: string | null }>(
    sql`select max(seq) as last from ${storeOf(tableId)}`,
  )
  const last = Number(rows[0]?.last ?? 0)
  for (let from = 0; from < last; from += BATCH) {
    await db.transaction(async (tx) => {
      await lockTable(tx, tableId, 'write')
      await sweepRange(tx, tableId, sql`seq > ${from} and seq <= ${from + BATCH}`)
    })
  }
  // Có lần sửa cột mới trong lúc đang dọn thì giữ lại lời hẹn để dọn thêm lượt nữa.
  await db
    .update(dataTables)
    .set({ sweepAt: null })
    .where(and(eq(dataTables.id, tableId), eq(dataTables.sweepAt, requestedAt)))
}

export function createSweeper({ db }: Pick<Services, 'db'>, log: Logger) {
  return async () => {
    const waiting = await db
      .select({ id: dataTables.id, sweepAt: dataTables.sweepAt })
      .from(dataTables)
      .where(and(isNotNull(dataTables.sweepAt), isNull(dataTables.deletedAt)))
    for (const { id, sweepAt } of waiting) {
      if (!sweepAt) continue
      await sweepTable(db, id, sweepAt).catch((error) =>
        log.error({ err: error, tableId: id }, 'Dọn bảng dữ liệu lỗi, sẽ thử lại'),
      )
    }
  }
}
