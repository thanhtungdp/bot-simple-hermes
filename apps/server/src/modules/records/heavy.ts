import type { Condition } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { type SQL, sql } from 'drizzle-orm'
import { PgDialect } from 'drizzle-orm/pg-core'
import type { Principal } from '../../kernel/principal'
import { findField, Lift, lifting, storeOf } from '../tables'
import { orderOf } from './filters'
import type { RecordScope } from './records.repo'

/** Lọc theo cột tính từ bảng khác: thử đọc thẳng chừng này trước, vì trang đầu thường có ngay. */
const QUICK_MS = 250
/** Sắp xếp nặng thì nhớ luôn thứ tự của chừng này dòng, để cuộn tiếp không phải tính lại. */
const WINDOW = 5_000
const COOL = 5
const FRESH_MS = 2_000
const MAX_KEPT = 50

const passes = (scope: RecordScope, ref: string) => {
  const { type, formula } = findField(scope.context.fields, ref)
  return type === 'link' || Boolean(formula?.tables.length)
}

/** Cùng bộ lọc, nhưng phần tính từ bảng khác được gom một lượt thay vì tính riêng từng dòng. */
export function liftOf(scope: RecordScope) {
  const { table, filter, also, conditionsOf } = scope
  const lift = new Lift()
  const within = <T>(build: () => T) => lifting(lift, build)
  const where = within(() => conditionsOf(filter, also))
  const light = ({ field }: Condition) => !passes(scope, field)
  // Khớp một trong các điều kiện thì bỏ bớt điều kiện nào cũng làm sót dòng.
  const kept =
    filter && (filter.match === 'all' || filter.conditions.every(light))
      ? { ...filter, conditions: filter.conditions.filter(light) }
      : undefined
  const store = storeOf(table.id)
  const from = () => {
    if (lift.size === 0) return sql`${store} t`
    // Không còn điều kiện nhẹ nào thì cứ gom cho cả bảng.
    const narrows = scope.searches || kept?.conditions.length || also.some(light)
    if (!narrows) return sql`${store} t ${lift.joins()}`
    const only = sql`select t.id from ${store} t where ${conditionsOf(kept, also.filter(light))}`
    return sql`${store} t ${lift.joins(only)}`
  }
  return { within, where, from }
}

interface Page {
  after: SQL
  offset: number
  limit: number
}
type Keys = { seq: string }[]
const read = async (tx: Tx, statement: SQL) => (await tx.execute<{ seq: string }>(statement)).rows

/** Quá giờ thì trả về trống, và giao dịch vẫn dùng tiếp được. */
async function quickly(tx: Tx, statement: SQL): Promise<Keys | undefined> {
  try {
    return await tx.transaction(async (inner) => {
      const { rows } = await inner.execute<{ before: string }>(
        sql`select current_setting('statement_timeout') as before`,
      )
      await inner.execute(sql`select set_config('statement_timeout', ${String(QUICK_MS)}, true)`)
      const found = await read(inner, statement)
      await inner.execute(sql`select set_config('statement_timeout', ${rows[0]?.before}, true)`)
      return found
    })
  } catch (error) {
    const { code } = ((error as Error).cause ?? error) as { code?: string }
    if (code === '57014') return undefined
    throw error
  }
}

const recent = new Map<string, { until: number; rows: Keys }>()
/** Vừa có người ghi thì thứ tự đã nhớ không còn chắc đúng. */
export const forgetKeys = () => recent.clear()

/** Số thứ tự của các dòng trong một trang. */
export async function pageKeys(
  tx: Tx,
  principal: Principal,
  scope: RecordScope,
  { after, offset, limit }: Page,
): Promise<string[]> {
  const { table, context, where, sorts, filter, also } = scope
  const seqs = (rows: Keys) => rows.map(({ seq }) => seq)
  const plain = sql`select t.seq from ${storeOf(table.id)} t where ${where}${after}
    order by ${orderOf(context, sorts)} limit ${limit} offset ${offset}`
  const sorted = sorts.some(({ field }) => passes(scope, field))
  const filtered = [...(filter?.conditions ?? []), ...also].some(({ field }) =>
    passes(scope, field),
  )
  if (!sorted && !filtered) return seqs(await read(tx, plain))
  if (!sorted) {
    const found = await quickly(tx, plain)
    if (found) return seqs(found)
  }
  const { within, where: gathered, from } = liftOf(scope)
  const order = within(() => orderOf(context, sorts))
  const start = Math.floor(offset / WINDOW) * WINDOW
  // Lấy dư một trang để trang nằm vắt qua hai khoảng vẫn đủ dòng.
  const statement = sql`select t.seq from ${from()} where ${gathered}${after}
    order by ${order} limit ${WINDOW + 500} offset ${start}`
  const { sql: text, params } = new PgDialect().sqlToQuery(statement)
  const key = JSON.stringify([principal.userId, principal.kind, principal.id, text, params])
  const known = recent.get(key)
  const started = Date.now()
  const rows = known && started < known.until ? known.rows : await read(tx, statement)
  if (rows !== known?.rows) {
    const took = Date.now() - started
    if (recent.size >= MAX_KEPT) recent.clear()
    if (took > 50) recent.set(key, { until: Date.now() + Math.max(FRESH_MS, took * COOL), rows })
  }
  return seqs(rows.slice(offset - start, offset - start + limit))
}
